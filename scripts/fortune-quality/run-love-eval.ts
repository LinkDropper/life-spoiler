/**
 * 연애 운세 고정 평가 세트 (명반 6개 × 연애 상태 섞음)
 *
 * 실행 (저장소 루트에서, .env.local의 OpenAI 키 사용, 1회 약 $0.15 + 판정 비용):
 *   set -a && source .env.local && set +a
 *   pnpm exec ts-node -r tsconfig-paths/register \
 *     -O '{"module":"commonjs","moduleResolution":"node"}' --transpile-only \
 *     scripts/fortune-quality/run-love-eval.ts <이름> [판정 모델, 기본 gpt-5.4]
 *   LOVE_EVAL_STATUS=solo 처럼 주면 그 연애 상태의 명반만 돈다.
 *
 * 결과: OS 임시 폴더의 love-eval/<이름>/ 에 사례별 JSON과 summary.json.
 *
 * 지표
 * - 코드 검사: 첫 시도 위반 수, 재생성 횟수, 최종 위반, 섹션 사이 반복, 직업 가정 단어, 시즌 밖 연도
 * - 독자 판정: judgeLoveReadability를 생성 모델과 다른 모델로 돌린 참고치.
 *   같은 프롬프트로 세 번 돌렸을 때 평균 4.2~7.7개로 흔들렸다(docs/love-fortune-quality-2026-11.md).
 *   명반 6개 1회로는 이 폭보다 작은 차이를 가릴 수 없다.
 */

import { mkdirSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

import type { LoveGuest } from "@/libs/services/ai/love-fact-format";
import {
  generateLoveInterpretation,
  judgeLoveCoherence,
  judgeLoveReadability,
  loveValidatorFor,
} from "@/libs/services/ai/love-interpreter";
import { findOutputViolations } from "@/libs/services/ai/output-validator";
import { generateZiweiChart } from "@/libs/zi-wei-dou-shu/core";
import type { ZiweiInput } from "@/libs/zi-wei-dou-shu/types";

const OPENAI_URL = "https://api.openai.com/";
const [, , variant = "run", judgeModel = "gpt-5.4"] = process.argv;
const OUT_DIR = join(tmpdir(), "love-eval", variant);

interface EvalCase {
  id: string;
  input: ZiweiInput;
  guest: LoveGuest;
}

const caseOf = (
  id: string,
  birthDate: string,
  birthTime: string,
  gender: "male" | "female",
  relationshipStatus: LoveGuest["relationshipStatus"],
  age: number
): EvalCase => ({
  id,
  input: { name: id, birthDate, birthTime, gender, calendarType: "solar" },
  guest: { gender, age, relationshipStatus, currentYear: 2026 },
});

/** 명궁 주성 5종, 좌표 칸 3종, 솔로·연애 중·기혼, 시즌 0~2개가 섞이게 고른 명반 */
const CASES: EvalCase[] = [
  caseOf("a", "2003-08-08", "16:40", "male", "solo", 23),
  caseOf("b", "1998-03-21", "07:10", "female", "solo", 28),
  caseOf("c", "1995-11-02", "22:30", "male", "dating", 31),
  caseOf("d", "1992-04-11", "09:00", "female", "dating", 34),
  caseOf("e", "1990-10-30", "11:40", "female", "married", 35),
  caseOf("f", "1994-08-22", "16:00", "male", "solo", 32),
];

const JOB_WORDS = /학교|캠퍼스|강의|수업|회사|직장|퇴근|출근|동아리|회식|야근/g;
const YEAR = /20\d\d년/g;
/** v2: 연애 중·기혼 결과의 1~3장에 새 사람을 만나는 장면이 섞였는지 */
const NEW_PERSON = /소개팅|새로운? (?:사람|인연)|처음 보는 사람|썸 타|새 만남/g;
/** v2: 솔로 결과의 1~3장에 지금 연인·배우자 장면이 섞였는지 */
const HAS_PARTNER = /연인과|배우자|남편|아내|남자친구|여자친구/g;
/** v2: 썸 마무리 한 줄이 세 장면 중 하나를 되풀이했는지 (앞 12자 기준) */
const oneLinerRepeats = (some: unknown): boolean => {
  const section = (some ?? {}) as {
    oneLiner?: string;
    steps?: { scene?: string }[];
  };
  const head = (section.oneLiner ?? "").replace(/\s/g, "").slice(0, 12);
  if (head.length < 12) return false;
  return (section.steps ?? []).some((st) =>
    (st.scene ?? "").replace(/\s/g, "").includes(head)
  );
};

const AGE_NUMBER = /\d+세|\d+대 (?:초반|중반|후반)/g;

interface CallUsage {
  /** 섹션 지시 첫머리 (어느 섹션 호출인지) */
  section: string;
  prompt: number;
  cached: number;
  completion: number;
  retry: boolean;
  first?: string;
}

let calls: CallUsage[] = [];
let judging = false;

/** OpenAI 호출을 가로채 사용량을 세고, 판정 호출만 판정 모델로 바꾼다 */
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  if (!String(input).startsWith(OPENAI_URL) || !init?.body) {
    return realFetch(input, init);
  }
  const body = JSON.parse(String(init.body)) as {
    model: string;
    messages: unknown[];
    reasoning_effort?: string;
  };
  const request = judging
    ? {
        ...init,
        body: JSON.stringify({
          ...body,
          model: judgeModel,
          reasoning_effort: undefined,
        }),
      }
    : init;
  const res = await realFetch(input, request);
  if (judging) return res;
  const data = (await res
    .clone()
    .json()
    .catch(() => ({}))) as {
    usage?: {
      prompt_tokens?: number;
      completion_tokens?: number;
      prompt_tokens_details?: { cached_tokens?: number };
    };
    choices?: { message?: { content?: string } }[];
  };
  const retry = body.messages.length > 2;
  const firstUser = (body.messages as { role: string; content: string }[]).find(
    (m) => m.role === "user"
  );
  const section =
    String(firstUser?.content ?? "")
      .split("\n---\n\n")[1]
      ?.slice(0, 8) ?? "";
  calls.push({
    section,
    prompt: data.usage?.prompt_tokens ?? 0,
    cached: data.usage?.prompt_tokens_details?.cached_tokens ?? 0,
    completion: data.usage?.completion_tokens ?? 0,
    retry,
    first: retry ? undefined : data.choices?.[0]?.message?.content,
  });
  return res;
}) as typeof fetch;

/** gpt-5.4-mini 단가 (1M 토큰당 USD) */
const costOf = (usage: CallUsage[]): number => {
  const sum = (pick: (u: CallUsage) => number) =>
    usage.reduce((total, u) => total + pick(u), 0);
  const cached = sum((u) => u.cached);
  const prompt = sum((u) => u.prompt);
  const completion = sum((u) => u.completion);
  return ((prompt - cached) * 0.75 + cached * 0.075 + completion * 4.5) / 1e6;
};

const firstViolationCodes = (usage: CallUsage[]): string[] =>
  usage
    .filter((u) => u.first)
    .flatMap((u) => {
      try {
        const parsed: unknown = JSON.parse(u.first ?? "");
        return findOutputViolations(parsed, "ko", loveValidatorFor()).map(
          (v) => `${u.section}|${v.code}:${v.match}`
        );
      } catch {
        return ["JSON_PARSE"];
      }
    });

const countOf = (text: string, pattern: RegExp): number =>
  (text.match(pattern) ?? []).length;

const runCase = async (c: EvalCase) => {
  calls = [];
  const chart = generateZiweiChart(c.input);
  const started = Date.now();
  const result = await generateLoveInterpretation(chart, c.guest);
  const seconds = (Date.now() - started) / 1000;
  const usage = calls;

  const all = result.sections;
  const finalViolations = Object.values(all).flatMap((section) =>
    findOutputViolations(section, "ko", loveValidatorFor()).map(
      (v) => `${v.code}:${v.match}`
    )
  );
  judging = true;
  const reader = await judgeLoveReadability(
    all,
    result.sheet,
    result.map.places
  );
  const coherence = await judgeLoveCoherence(
    all,
    result.sheet,
    result.map.places
  );
  judging = false;

  const text = JSON.stringify(all);
  const outsideSeasons = JSON.stringify({ ...all, love_seasons: undefined });
  const frontChapters = JSON.stringify([
    all.love_partner,
    all.love_us,
    all.love_seasons,
    all.love_places,
  ]);
  const checklist = (all.love_us?.checklist ?? []) as { item?: string }[];
  const firstItemExact =
    result.frame === "solo"
      ? null
      : checklist[0]?.item ===
        (result.sheet.lasting?.title ?? result.sheet.attract?.title);
  const row = {
    id: c.id,
    label: result.sheet.label,
    status: c.guest.relationshipStatus,
    calls: usage.length,
    retries: usage.filter((u) => u.retry).length,
    cost: +costOf(usage).toFixed(4),
    seconds: +seconds.toFixed(1),
    firstViolations: firstViolationCodes(usage).length,
    firstViolationCodes: firstViolationCodes(usage),
    finalViolations,
    repeatsLeft: Object.keys(result.repeats.remaining).length,
    reader: reader.length,
    readerNoContext: reader.filter((r) => r.verdict === "no_context").length,
    jobWords: countOf(text, JOB_WORDS),
    yearsOutsideSeasons: countOf(outsideSeasons, YEAR),
    frameLeak:
      result.frame === "solo"
        ? countOf(frontChapters, HAS_PARTNER)
        : countOf(frontChapters, NEW_PERSON),
    ageNumbers: countOf(text, AGE_NUMBER),
    firstItemExact,
    oneLinerRepeat: oneLinerRepeats(all.love_some),
    coherence: coherence.length,
    coherenceByType: coherence.reduce<Record<string, number>>((acc, f) => {
      acc[f.type] = (acc[f.type] ?? 0) + 1;
      return acc;
    }, {}),
  };
  writeFileSync(
    join(OUT_DIR, `${c.id}.json`),
    JSON.stringify({ row, reader, coherence, result }, null, 2)
  );
  return row;
};

const main = async () => {
  mkdirSync(OUT_DIR, { recursive: true });
  const rows: Awaited<ReturnType<typeof runCase>>[] = [];
  // 사례는 차례대로 돈다 (사용량을 사례별로 나눠 세기 위해)
  const only = process.env.LOVE_EVAL_STATUS;
  const cases = only
    ? CASES.filter((c) => c.guest.relationshipStatus === only)
    : CASES;
  for (const c of cases) {
    const row = await runCase(c);
    rows.push(row);
    console.log(JSON.stringify(row));
  }
  const mean = (pick: (r: (typeof rows)[number]) => number) =>
    +(rows.reduce((total, r) => total + pick(r), 0) / rows.length).toFixed(3);
  const total = (pick: (r: (typeof rows)[number]) => number) =>
    rows.reduce((sum, r) => sum + pick(r), 0);
  const summary = {
    variant,
    judgeModel,
    cases: rows.length,
    retries: mean((r) => r.retries),
    cost: mean((r) => r.cost),
    seconds: mean((r) => r.seconds),
    firstViolations: mean((r) => r.firstViolations),
    finalViolations: total((r) => r.finalViolations.length),
    repeatsLeft: total((r) => r.repeatsLeft),
    reader: mean((r) => r.reader),
    readerNoContext: total((r) => r.readerNoContext),
    jobWords: total((r) => r.jobWords),
    yearsOutsideSeasons: total((r) => r.yearsOutsideSeasons),
    frameLeak: total((r) => r.frameLeak),
    ageNumbers: total((r) => r.ageNumbers),
    oneLinerRepeat: rows.filter((r) => r.oneLinerRepeat).length,
    coherence: mean((r) => r.coherence),
  };
  writeFileSync(
    join(OUT_DIR, "summary.json"),
    JSON.stringify({ summary, rows }, null, 2)
  );
  console.log("SUMMARY", JSON.stringify(summary));
  console.log(`결과: ${OUT_DIR}`);
};

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
