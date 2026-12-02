import type { LoveSectionKey } from "./prompts/love-ko";
import { findOutputViolations } from "./output-validator";
import type { OutputValidatorOptions } from "./output-validator";
import { chatCompletion, parseJsonResponse } from "./provider";
import type { GeminiResponseSchema } from "./types";

// ============================================================
// 연애 운세 편집 단계 (실험): 초안에서 기계가 쓴 티가 나는 구간만 찾아 그 부분만 고친다.
//
// 근거
// - Chakrabarty et al., "AI-Slop to AI-Polish?" (arXiv 2504.07532): 전문 작가 편집으로 본
//   LLM 글의 결함(어색한 말, 막연함, 상투어, 꾸민 문장, 불필요한 설명)을 구간 단위로 찾아
//   고치면, 전문 작가 평가에서 초안보다 나은 순위(평균 1.58 vs 2.26)를 받았다.
// - Paech et al., "Antislop" (ICLR 2026): 금지어를 프롬프트로 지시하는 방식은 효과가 약하고
//   역효과가 날 수 있다. 그래서 생성 프롬프트에 금지 목록을 늘리지 않고, 생성 뒤에 고친다.
// - 한국어 대조 코퍼스 측정(humanize-korean 실증 노트, 사람 60편 vs AI 60편): 부정 대구
//   'A가 아니라 B'(9.2배), 연결어미 뒤 쉼표, 쉼표 과다가 모델과 무관하게 AI 쪽에 많았다.
//
// 전체를 다시 쓰게 하면 뜻이 바뀐다(같은 연구들의 의미 드리프트 보고). 그래서 바꿀 구간과
// 바꿀 말만 받아 코드로 끼워 넣고, 원문에 없는 구간이나 검사 위반을 늘리는 편집은 버린다.
// ============================================================

const POLISH_SYSTEM = `당신은 20~30대 독자를 둔 한국어 연애 칼럼 편집자예요. AI가 쓴 연애 운세 초안을 받아, 사람이 쓴 글처럼 읽히지 않는 구간만 골라 고쳐요.

## 고칠 구간 (전문 작가가 AI 초안에서 가장 많이 고친 유형)
1. 어색한 말: 한국 사람이 실제로 쓰지 않는 단어 조합, 번역한 것 같은 표현, 뜻이 바로 안 잡히는 추상 명사구. (예: "관계의 기준을 정리하다", "조력이 붙다")
2. 꾸민 연출: 연극 지시문처럼 초 단위 시간, 손에 든 물건, 걸음·자세를 하나하나 지정하는 문장. 사람은 조언할 때 이렇게 말하지 않아요.
3. 해설 말투: 별·자리·기운이 "들어온다", "힘을 받는다", "성향이 들어와 있다"처럼 계산 근거를 설명하는 말이 본문에 새어 나온 것. 그 사람의 모습이나 일어나는 일로 바꿔요.
4. 사람이 안 하는 대사: 큰따옴표 안이나 대사 칸의 말이 실제 연인·친구 사이에서 안 나올 말투면 고쳐요. 사람은 서운하거나 좋을 때 "나는 이런 게 서운해", "이거 좋다"처럼 자기 마음을 짧게 말해요. 상황을 정리·선언하는 말("~건 이거야", "~하자")이나 설명하는 말은 그렇게 바꿔요.
5. 공식처럼 반복되는 문형: "A하기보다 B", "A가 아니라 B" 대구, 연결어미 뒤 쉼표("~지만,"), 문장마다 같은 "~해서 ~해요" 꼴. 한 문단에 두 번 이상이면 하나를 남기고 풀어요.
6. 막연한 말과 군더더기: 무엇을 말하는지 잡히지 않는 문장, 앞 문장을 다시 말하는 문장. 막연하면 같은 뜻을 쉬운 말로 또렷하게, 군더더기는 줄여요.

## 고치는 법
- 고칠 필요가 없는 문장은 그대로 두세요. 잘 쓴 칸은 편집을 하나도 내지 않아도 돼요.
- 뜻, 연도, 숫자, 별 개수, 판정은 바꾸지 마세요. 새 사실이나 새 장면을 더하지 마세요.
- 해요체와 존댓말을 지키고, 큰따옴표 안 대사는 반말을 지켜요. '내가', '그 사람', '상대' 같은 가리키는 말은 원문 그대로 두세요.
- 독자가 읽다가 걸릴 만한 곳만 고치세요. 띄어쓰기나 조사 하나 바꾸는 정도의 사소한 편집은 내지 마세요.
- 별 이름, 궁 이름, 자미두수 용어는 쓰지 마세요.
- before는 원문에서 글자 그대로 복사한 연속 구간(한 문장 이하)이어야 해요. after는 그 구간을 바꿀 말이에요.
- category에 위 유형 번호를 쓰세요.

## 응답
요청된 JSON 형식으로만 답하세요.`;

const POLISH_SCHEMA: GeminiResponseSchema = {
  type: "object",
  properties: {
    edits: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "integer" },
          category: { type: "integer" },
          before: { type: "string" },
          after: { type: "string" },
        },
        required: ["id", "category", "before", "after"],
      },
    },
  },
  required: ["edits"],
};

/** 고치지 않는 칸: 근거 번호·판정·연도와 화면 소제목 */
const FROZEN_KEYS = new Set([
  "basis",
  "judgment",
  "year",
  "stage",
  "moment",
  "timing",
]);

export interface PolishEdit {
  section: LoveSectionKey;
  category: number;
  before: string;
  after: string;
  /** 적용 여부와 버린 이유 */
  applied: boolean;
  reason?: "not_found" | "ambiguous" | "violation";
}

interface Slot {
  id: number;
  get: () => string;
  set: (text: string) => void;
}

const collectSlots = (root: Record<string, unknown>): Slot[] => {
  const slots: Slot[] = [];
  const walk = (holder: Record<string, unknown> | unknown[]): void => {
    for (const [k, v] of Object.entries(holder)) {
      if (FROZEN_KEYS.has(k)) continue;
      if (typeof v === "string") {
        const key = Array.isArray(holder) ? Number(k) : k;
        slots.push({
          id: slots.length + 1,
          get: () => (holder as Record<string, string>)[key],
          set: (text) => {
            (holder as Record<string, string>)[key] = text;
          },
        });
      } else if (v && typeof v === "object") {
        walk(v as Record<string, unknown>);
      }
    }
  };
  walk(root);
  return slots;
};

/** 따옴표 모양만 맞춘다 (글자 수가 같아 위치를 그대로 쓸 수 있다) */
const norm = (text: string): string =>
  text.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");

const countOf = (text: string, part: string): number =>
  part ? text.split(part).length - 1 : 0;

const editOnce = async (
  key: LoveSectionKey,
  parsed: Record<string, unknown>,
  validator: OutputValidatorOptions
): Promise<{ parsed: Record<string, unknown>; edits: PolishEdit[] }> => {
  const draft = structuredClone(parsed);
  const slots = collectSlots(draft);
  if (!slots.length) return { parsed, edits: [] };
  const response = await chatCompletion(
    [
      { role: "system", content: POLISH_SYSTEM },
      {
        role: "user",
        content: slots.map((s) => `[${s.id}] ${s.get()}`).join("\n"),
      },
    ],
    { responseSchema: POLISH_SCHEMA, temperature: EDIT_TEMPERATURE }
  );
  const { edits = [] } = parseJsonResponse<{
    edits?: { id: number; category: number; before: string; after: string }[];
  }>(response);
  const violationsOf = (value: unknown) =>
    findOutputViolations(value, "ko", validator).length;
  const results: PolishEdit[] = [];
  for (const e of edits) {
    const base = {
      section: key,
      category: e.category,
      before: e.before,
      after: e.after,
    };
    if (norm(e.before) === norm(e.after)) continue;
    // 모델이 칸 번호를 틀리게 적는 일이 많아, 구간이 들어 있는 칸을 직접 찾는다
    const hits = slots.filter((s) => countOf(norm(s.get()), norm(e.before)));
    const [slot] = hits;
    if (!slot) {
      results.push({ ...base, applied: false, reason: "not_found" });
      continue;
    }
    const text = slot.get();
    if (hits.length > 1 || countOf(norm(text), norm(e.before)) > 1) {
      results.push({ ...base, applied: false, reason: "ambiguous" });
      continue;
    }
    const start = norm(text).indexOf(norm(e.before));
    const before = violationsOf(draft);
    slot.set(
      text.slice(0, start) + e.after + text.slice(start + e.before.length)
    );
    if (violationsOf(draft) > before) {
      slot.set(text);
      results.push({ ...base, applied: false, reason: "violation" });
      continue;
    }
    results.push({ ...base, applied: true });
  }
  return { parsed: draft, edits: results };
};

/** 편집 후보 수. 논문은 20개였지만 섹션 9개 × 비용을 고려해 줄였다 */
const CANDIDATES = 3;
/** 후보끼리 서로 다른 구간을 고치게 온도를 둔다 */
const EDIT_TEMPERATURE = 0.9;

const PICK_SYSTEM = `당신은 20~30대 독자를 둔 한국어 연애 칼럼 편집장이에요. 같은 글의 여러 판본을 받아, 사람이 쓴 글처럼 가장 자연스럽게 읽히는 판본 하나를 골라요.
기준은 이 순서예요.
1. 한국 사람이 실제로 쓰는 말인가. 번역한 듯한 말, 계산 근거를 설명하는 말투, 연극 지시문 같은 동작 지정, 실제 대화에서 안 나올 대사가 적을수록 좋아요.
2. 뜻이 또렷한가. 무엇을 말하는지 바로 잡혀야 해요.
3. 판본끼리 뜻이 달라졌다면, 원래 뜻을 지킨 판본을 고르세요.
판본에 붙은 글자는 무작위 순서예요. 요청된 JSON 형식으로만 답하세요.`;

const PICK_SCHEMA: GeminiResponseSchema = {
  type: "object",
  properties: { reason: { type: "string" }, best: { type: "string" } },
  required: ["reason", "best"],
};

const textOf = (parsed: Record<string, unknown>): string =>
  collectSlots(structuredClone(parsed))
    .map((s) => s.get())
    .join("\n");

/**
 * 편집 후보를 여러 개 만들고 초안까지 함께 놓고 하나를 고른다.
 * (AI-Slop to AI-Polish: 후보 N개 중 품질 평가로 고른 편집이 전문 작가 평가에서 가장 앞섰고,
 * 초안보다 못한 후보는 버렸다. 우리는 학습된 평가 모델이 없어 같은 모델에게 고르게 한다.)
 */
const polishSection = async (
  key: LoveSectionKey,
  parsed: Record<string, unknown>,
  validator: OutputValidatorOptions
): Promise<{
  parsed: Record<string, unknown>;
  edits: PolishEdit[];
  picked: number;
}> => {
  const candidates = await Promise.all(
    Array.from({ length: CANDIDATES }, () => editOnce(key, parsed, validator))
  );
  const versions = [{ parsed, edits: [] as PolishEdit[] }, ...candidates];
  const order = versions.map((_, i) => i).sort(() => Math.random() - 0.5);
  const letters = "ABCDEFGH";
  const response = await chatCompletion(
    [
      { role: "system", content: PICK_SYSTEM },
      {
        role: "user",
        content: order
          .map((v, i) => `## 판본 ${letters[i]}\n${textOf(versions[v].parsed)}`)
          .join("\n\n"),
      },
    ],
    { responseSchema: PICK_SCHEMA }
  );
  const { best = "A" } = parseJsonResponse<{ best?: string }>(response);
  const picked = order[letters.indexOf(best.trim().charAt(0))] ?? 0;
  return { ...versions[picked], picked };
};

export const polishLoveSections = async (
  sections: Partial<Record<LoveSectionKey, Record<string, unknown>>>,
  validator: OutputValidatorOptions
): Promise<{
  sections: Partial<Record<LoveSectionKey, Record<string, unknown>>>;
  edits: PolishEdit[];
  /** 섹션마다 고른 판본 (0 = 초안 유지) */
  picked: Partial<Record<LoveSectionKey, number>>;
}> => {
  const entries = Object.entries(sections).filter(
    (entry): entry is [LoveSectionKey, Record<string, unknown>] => !!entry[1]
  );
  const polished = await Promise.all(
    entries.map(([key, parsed]) => polishSection(key, parsed, validator))
  );
  return {
    sections: Object.fromEntries(
      entries.map(([key], i) => [key, polished[i].parsed])
    ),
    edits: polished.flatMap((p) => p.edits),
    picked: Object.fromEntries(
      entries.map(([key], i) => [key, polished[i].picked])
    ),
  };
};
