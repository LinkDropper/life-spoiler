import {
  loveMapSeedOf,
  pickLovePlaces,
  pickLoveRegion,
} from "@/libs/fortune/love-map";
import type { PickedPlace } from "@/libs/fortune/love-map";
import type { LovePlaceRegion } from "@/libs/fortune/love-places";
import { calculateDayun } from "@/libs/zi-wei-dou-shu/calculators/dayun";
import { buildLoveChartFacts } from "@/libs/zi-wei-dou-shu/calculators/love-chart-facts";
import type {
  ChartFact,
  ChartFactGroup,
} from "@/libs/zi-wei-dou-shu/calculators/love-chart-facts";
import { buildLoveFactSheet } from "@/libs/zi-wei-dou-shu/calculators/love-fortune-facts";
import type {
  LoveFactSheet,
  LoveTrait,
} from "@/libs/zi-wei-dou-shu/calculators/love-fortune-facts";
import { buildLoveSeasonTimelineV3 } from "@/libs/zi-wei-dou-shu/calculators/love-seasons-v3";
import type { LoveSeasonV3Timeline } from "@/libs/zi-wei-dou-shu/calculators/love-seasons-v3";
import type { ZiweiChart } from "@/libs/zi-wei-dou-shu/types";

import {
  formatConflictKo,
  formatCouplePartnerKo,
  formatGuestKo,
  formatManualKo,
  formatPartnerKo,
  formatPlacesKo,
  formatPrescriptionKo,
  formatSeasonsKo,
  formatSkinshipKo,
  formatSomeKo,
  formatTraitsKo,
} from "./love-fact-format";
import type { LoveGuest } from "./love-fact-format";
import { polishLoveSections } from "./love-polish";
import type { PolishEdit } from "./love-polish";
import {
  formatChartFactsKo,
  formatNowTimingKo,
  formatSkinshipAxesKo,
  formatTimelineV3Ko,
} from "./love-chart-format";
import type { OutputValidatorOptions } from "./output-validator";
import {
  LOVE_FACTS_SYSTEM_PROMPT_KO,
  loveFactsUserPromptKo,
} from "./prompts/love-facts-ko";
import { LOVE_SYSTEM_PROMPT_KO, loveUserPromptKo } from "./prompts/love-ko";
import type { LoveFrame, LoveSectionKey } from "./prompts/love-ko";
import { chatCompletion, parseJsonResponse } from "./provider";
import type {
  GeminiMessage,
  GeminiResponseSchema,
  GeminiSchemaProperty,
} from "./types";
import { completeWithViolationRetry, withJudgment } from "./violation-retry";

// ============================================================
// 연애 운세 v2 (KO). 설계: specs/love-fortune-v2.md
// 예고편은 엔진 값만 쓴다(LLM 없음). 본편 8섹션 병렬 →
// 섹션 사이 반복 검사 → 겹친 섹션만 1회 재생성.
// 숫자·라벨·칸 이름·사람 이름·연도는 엔진이 정하고 LLM은 설명만 쓴다.
// ============================================================

const STRING: GeminiSchemaProperty = { type: "string" };

const objectOf = (
  properties: Record<string, GeminiSchemaProperty>
): GeminiSchemaProperty => ({
  type: "object",
  properties,
  required: Object.keys(properties),
});

const arrayOf = (
  item: Record<string, GeminiSchemaProperty>,
  count: number
): GeminiSchemaProperty => ({
  type: "array",
  items: objectOf(item),
  minItems: count,
  maxItems: count,
});

const SUB_SECTION = { heading: STRING, body: STRING };

/**
 * judgment → 본문 → 제목 순서 (속성 순서 = 생성 순서).
 * 이유는 따로 칸을 두지 않고 장면 칸 문단 끝에 붙인다. 이유 칸을 따로 두면
 * 이유·개인화는 올랐지만 이해·맥락 점수가 내려갔다(docs/love-fortune-quality-2026-11.md §5).
 */
const section = (
  body: Record<string, GeminiSchemaProperty>
): GeminiResponseSchema =>
  withJudgment({
    type: "object",
    properties: { ...body, headline: STRING },
    required: [...Object.keys(body), "headline"],
  });

const PERSON = objectOf({ scene: STRING, voice: STRING });

const schemaFor = (
  key: LoveSectionKey,
  sheet: LoveFactSheet
): GeminiResponseSchema => {
  const marked = sheet.timeline.years;
  const seasonCount = marked.filter((y) => y.kind === "season").length;
  const restCount = marked.filter((y) => y.kind === "rest").length;
  switch (key) {
    case "love_partner":
      return section({
        profile: objectOf({
          personality: STRING,
          firstDate: STRING,
          catchphrase: STRING,
          withMe: STRING,
        }),
        ...(sheet.attract ? { attract: PERSON } : {}),
        ...(sheet.lasting ? { lasting: PERSON } : {}),
      });
    case "love_us":
      return section({
        checklist: arrayOf({ item: STRING, tip: STRING }, 5),
        ...(sheet.attract ? { attract: objectOf({ scene: STRING }) } : {}),
        ...(sheet.lasting ? { lasting: PERSON } : {}),
      });
    case "love_seasons":
      return section({
        ...(seasonCount
          ? {
              seasons: arrayOf(
                {
                  year: { type: "integer" },
                  title: STRING,
                  body: STRING,
                  todo: STRING,
                },
                seasonCount
              ),
            }
          : {}),
        ...(restCount
          ? {
              rests: arrayOf(
                {
                  year: { type: "integer" },
                  title: STRING,
                  body: STRING,
                  todo: STRING,
                },
                restCount
              ),
            }
          : {}),
      });
    case "love_places":
      return section({
        places: arrayOf({ scene: STRING }, sheet.places.length),
        charm: STRING,
      });
    case "love_some":
      return section({
        steps: arrayOf(
          { stage: STRING, scene: STRING, partnerVoice: STRING },
          3
        ),
        oneLiner: STRING,
      });
    case "love_skinship":
      return section({
        steps: arrayOf({ moment: STRING, timing: STRING, scene: STRING }, 3),
        expressionStyle: STRING,
        antidote: STRING,
      });
    case "love_conflict":
      return section({
        subSections: arrayOf(SUB_SECTION, 2),
        antidote: STRING,
      });
    case "love_manual":
      return section({
        likes: arrayOf({ item: STRING, why: STRING }, 3),
        hard: arrayOf({ item: STRING, why: STRING }, 3),
        soothe: STRING,
      });
    case "love_prescription":
      return section({
        actions: arrayOf({ title: STRING, scene: STRING }, 3),
        closing: STRING,
      });
  }
};

/** 섹션마다 그 섹션 재료만 넘긴다 */
const dataFor = (
  key: LoveSectionKey,
  sheet: LoveFactSheet,
  guest: LoveGuest,
  picked: PickedPlace[]
): string => {
  switch (key) {
    case "love_partner":
      return formatPartnerKo(sheet);
    case "love_us":
      return formatCouplePartnerKo(sheet, guest);
    case "love_seasons":
      return formatSeasonsKo(sheet, guest);
    case "love_places":
      return formatPlacesKo(sheet, guest, picked);
    case "love_some":
      return formatSomeKo(sheet);
    case "love_skinship":
      return formatSkinshipKo(sheet);
    case "love_conflict":
      return formatConflictKo(sheet);
    case "love_manual":
      return formatManualKo(sheet);
    case "love_prescription":
      return formatPrescriptionKo(sheet, guest);
  }
};

export const loveFrameOf = (guest: LoveGuest): LoveFrame =>
  guest.relationshipStatus === "dating"
    ? "dating"
    : guest.relationshipStatus === "married"
      ? "married"
      : "solo";

/** 손님 정보 옮겨 적기 검사. 직업은 프롬프트에 넘기지 않지만 모델이 지어낼 수 있어 같이 잡는다 */
const GUEST_ECHO =
  /((?:대학생|학생|직장인|취준생|프리랜서)(?:이라서|이라|인 |이면|이니까|으로서)|만 ?\d+세|\d+세(?:인|로|라|가|에))/g;
/**
 * 직업을 가정한 말. 직업은 입력받지 않으므로 출퇴근·학교 생활을 전제한 장면은 다 추측이다.
 * 고정 평가 세트(명반 6개)에서 계획 단계 없이 돌리면 회차마다 "퇴근하고 집에 와서"가 5~6곳 나왔다.
 */
const JOB_ASSUMPTION =
  /(퇴근|출근|회식|야근|사무실|직장|회사|강의실|캠퍼스|수업|학교|동아리)/g;
/**
 * 명사 뒤에 "해요"를 바로 붙인 깨진 어미. 캐릭터 이름("~사람")으로 판정을 맺다가
 * "~사람해요"가 나왔다(2026-11-30 로컬 확인).
 */
const NOUN_HAEYO = /(?:사람|타입|쪽)해요/g;
/**
 * 동작 동사 뒤에 "해요"를 붙인 깨진 어미. v2 1회차 연애 중 스킨십에서
 * "손을 잡아해요", "먼저 안아해요", "입맞춰해요"가 나왔다(동작 이름을 moment 칸에 받은 뒤).
 * "좋아해요·싫어해요"는 맞는 말이라 동작 동사만 고른다.
 */
const VERB_HAEYO = /(?:잡아|안아|맞춰|껴안아|쓰다듬어|기대어|안겨)해요/g;
const READER_AS_GUEST =
  /손님(?=[은이의도께에한]|\s|쪽)|당신(?=[은이의도께에한을]|\s)/g;

export const loveValidatorFor = (): OutputValidatorOptions => {
  return {
    // 캐릭터 이름이 "~사람"으로 끝나 판정 맺음 횟수 기준을 한 번 늘린다
    maxJudgmentEndings: 3,
    extraRules: [
      { code: "THIRD_PERSON", pattern: READER_AS_GUEST },
      { code: "BROKEN_ENDING", pattern: NOUN_HAEYO },
      { code: "BROKEN_ENDING", pattern: VERB_HAEYO },
      { code: "CONTEXT_MISMATCH", pattern: GUEST_ECHO },
      { code: "CONTEXT_MISMATCH", pattern: JOB_ASSUMPTION },
    ],
  };
};

interface SectionResult {
  parsed: Record<string, unknown>;
  messages: GeminiMessage[];
  response: string;
}

const runSection = async (
  key: LoveSectionKey,
  sheet: LoveFactSheet,
  guest: LoveGuest,
  messages: GeminiMessage[],
  factsMode = false
): Promise<SectionResult> => {
  const { parsed, response } = await completeWithViolationRetry<
    Record<string, unknown>
  >(messages, {
    language: "ko",
    completion: {
      responseSchema:
        factsMode && key !== "love_places"
          ? factsSchemaFor(key, sheet)
          : schemaFor(key, sheet),
    },
    validator: {
      ...loveValidatorFor(),
      ...(factsMode ? { skipKeys: ["basis"] } : {}),
    },
    label: `love:${key}`,
  });
  return { parsed, messages, response };
};

/**
 * 섹션마다 넘길 연애 성격. 모든 섹션에 같은 목록을 주면 같은 성격을 골라
 * 섹션 사이 반복이 늘고 재생성이 2.5 → 5.3회로 늘었다(docs/love-fortune-quality-2026-11.md §5).
 */
/**
 * 언제·어디서·처방은 사건과 장소 장면이라 성격 재료를 넘기지 않는다. v2-9 맥락 판정에서
 * 이 세 섹션의 이유 문장이 "다정함이 여러 곳으로 퍼지는 편이라"(시장 데이트), "아이나 후배를
 * 단정하게 대하듯"(산길) 같이 장면과 상관없는 성격을 끌어왔다. "맞는 성격이 없으면 쓰지 마세요"
 * 지시로는 막히지 않았다.
 */
const TRAIT_ROLES: Record<LoveSectionKey, readonly LoveTrait["role"][]> = {
  love_partner: ["relation"],
  love_us: ["relation"],
  love_seasons: [],
  love_places: [],
  love_some: ["self"],
  love_skinship: ["self", "core"],
  love_conflict: ["self", "core"],
  love_manual: ["self", "core"],
  love_prescription: [],
};

const requestSection = (
  key: LoveSectionKey,
  sheet: LoveFactSheet,
  guest: LoveGuest,
  picked: PickedPlace[]
): Promise<SectionResult> => {
  const user = [
    formatGuestKo(guest),
    ...(TRAIT_ROLES[key].length
      ? [formatTraitsKo(sheet, TRAIT_ROLES[key], loveFrameOf(guest) !== "solo")]
      : []),
    dataFor(key, sheet, guest, picked),
    "---",
    loveUserPromptKo(key, loveFrameOf(guest)),
  ].join("\n\n");
  return runSection(key, sheet, guest, [
    { role: "system", content: LOVE_SYSTEM_PROMPT_KO },
    { role: "user", content: user },
  ]);
};

// ------------------------------------------------------------
// 실험: 명반 사실 해석 방식. 엔진은 별·자리·성질만 넘기고 모델이 엮어 해석한다.
// basis(쓴 사실 번호)를 맨 앞에 두어 사실을 먼저 고르고 쓰게 한다.
// ------------------------------------------------------------

const factsSchemaFor = (
  key: LoveSectionKey,
  sheet: LoveFactSheet
): GeminiResponseSchema => {
  const base = schemaFor(key, sheet);
  const extra: Record<string, GeminiSchemaProperty> =
    key === "love_conflict" ? { cardName: STRING, cardWord: STRING } : {};
  return {
    ...base,
    properties: {
      basis: { type: "array", items: STRING },
      ...extra,
      ...base.properties,
    },
    required: ["basis", ...Object.keys(extra), ...(base.required ?? [])],
  };
};

const FACT_GROUPS: Record<LoveSectionKey, readonly ChartFactGroup[]> = {
  love_partner: ["partner", "flying", "self"],
  love_us: ["partner", "flying"],
  love_seasons: [],
  love_places: [],
  love_some: ["self", "inner", "peach"],
  love_skinship: ["peach", "self"],
  love_conflict: ["conflict", "self", "partner"],
  love_manual: ["self", "inner", "partner"],
  love_prescription: ["self", "conflict"],
};

export interface LoveFactsContext {
  facts: ChartFact[];
  timeline: LoveSeasonV3Timeline;
}

const requestFactsSection = (
  key: LoveSectionKey,
  sheet: LoveFactSheet,
  guest: LoveGuest,
  picked: PickedPlace[],
  ctx: LoveFactsContext
): Promise<SectionResult> => {
  if (key === "love_places") return requestSection(key, sheet, guest, picked);
  const groups = FACT_GROUPS[key];
  const user = [
    formatGuestKo(guest),
    ...(groups.length ? [formatChartFactsKo(ctx.facts, groups)] : []),
    ...(key === "love_seasons"
      ? [formatTimelineV3Ko(ctx.timeline, guest)]
      : []),
    ...(key === "love_prescription" ? [formatNowTimingKo(ctx.timeline)] : []),
    ...(key === "love_skinship" ? [formatSkinshipAxesKo(sheet)] : []),
    "---",
    loveFactsUserPromptKo(key, loveFrameOf(guest)),
  ].join("\n\n");
  return runSection(
    key,
    sheet,
    guest,
    [
      { role: "system", content: LOVE_FACTS_SYSTEM_PROMPT_KO },
      { role: "user", content: user },
    ],
    true
  );
};

// ------------------------------------------------------------
// 섹션 사이 반복 검사. 섹션을 병렬로 만들어 서로를 못 보니, 다 만든 뒤
// 어절 3개짜리 구절이 앞 섹션과 겹치면 그 섹션만 다시 쓰게 한다.
// ------------------------------------------------------------

const collectText = (value: unknown, skip: ReadonlySet<string>): string[] => {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap((v) => collectText(v, skip));
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([k, v]) =>
      skip.has(k) ? [] : collectText(v, skip)
    );
  }
  return [];
};

/** 숫자·연도처럼 엔진이 정해 겹쳐도 되는 칸은 빼고 본다 */
const SKIP_KEYS = new Set(["year", "timing", "moment", "stage", "basis"]);

const phrasesOf = (parsed: unknown): Set<string> => {
  const out = new Set<string>();
  for (const text of collectText(parsed, SKIP_KEYS)) {
    const words = text
      .replace(/["“”'‘’.,!?…()]/g, " ")
      .split(/\s+/)
      .filter(Boolean);
    for (let i = 0; i + 3 <= words.length; i += 1) {
      const phrase = words.slice(i, i + 3).join(" ");
      // "수 있어요" 같은 짧은 말끝 조합은 어디에나 나와서 뺀다
      if (phrase.replace(/\s/g, "").length >= 9) out.add(phrase);
    }
  }
  return out;
};

/** 엔진이 정해 섹션마다 써도 되는 말 (캐릭터·칸·사람 이름) */
const allowedPhrases = (sheet: LoveFactSheet): string[] =>
  [
    sheet.label,
    sheet.quadrant.name,
    sheet.attract?.title,
    sheet.lasting?.title,
    sheet.conflict.label,
    sheet.idealType?.name,
  ].filter((t): t is string => !!t);

const findRepeats = (
  order: LoveSectionKey[],
  results: Partial<Record<LoveSectionKey, Record<string, unknown>>>,
  sheet: LoveFactSheet
): Partial<Record<LoveSectionKey, string[]>> => {
  const allowed = allowedPhrases(sheet);
  const seen = new Set<string>();
  const repeats: Partial<Record<LoveSectionKey, string[]>> = {};
  for (const key of order) {
    const phrases = phrasesOf(results[key]);
    const hits = [...phrases].filter(
      (p) => seen.has(p) && !allowed.some((a) => a.includes(p))
    );
    if (hits.length > 0) repeats[key] = hits;
    phrases.forEach((p) => seen.add(p));
  }
  return repeats;
};

const repeatFeedback = (phrases: string[]): string =>
  `방금 답에 다른 섹션에서 이미 쓴 구절이 있어요: ${phrases
    .slice(0, 8)
    .map((p) => `"${p}"`)
    .join(
      ", "
    )}. 섹션을 이어서 읽기 때문에 같은 말이 다시 나오면 되풀이로 읽혀요. 그 구절 자리에 이 섹션 재료로 만든 새 장면과 새 말을 써 주세요. 같은 JSON 형식은 그대로 두고 다시 써 주세요.`;

// ------------------------------------------------------------
// 일반 독자 판정. 인생 운세 품질 측정(docs/lifetime-fortune-quality-2026-11.md §14)에서
// 쓴 "자미두수를 모르는 20~30대 독자" 판정. 측정 스크립트에서 버전 비교용으로 쓴다.
// 판정 모델이 생성 모델과 같아 수치는 방향 참고치다.
// ------------------------------------------------------------

/** 화면에 나오지 않거나 엔진이 정한 칸은 판정하지 않는다 */
const READER_SKIP = new Set([...SKIP_KEYS, "judgment"]);

const SECTION_NAME: Record<LoveSectionKey, string> = {
  love_partner: "운명의 상대",
  love_us: "우리 둘",
  love_seasons: "언제",
  love_places: "어디서",
  love_some: "썸 (또는 사귄 첫 석 달)",
  love_skinship: "스킨십",
  love_conflict: "싸울 때",
  love_manual: "사용설명서",
  love_prescription: "연애 처방",
};

const FIELD_LABEL: Record<string, string> = {
  headline: "섹션 제목",
  heading: "소제목",
  title: "이름",
  partnerVoice: "상대 대사",
  voice: "그 사람 대사",
  oneLiner: "마무리 한 줄",
  closing: "마무리 한 줄",
  catchphrase: "상대 말버릇",
  item: "항목",
  tip: "팁",
  why: "이유",
  soothe: "달래는 법",
  antidote: "해독제",
  todo: "해 볼 일",
};

/** 제목·이름·대사는 통째로, 본문은 문장으로 나눈다 */
const WHOLE_FIELDS = new Set([
  "headline",
  "heading",
  "title",
  "partnerVoice",
  "voice",
]);

interface ReaderEntry {
  id: number;
  section: LoveSectionKey;
  label: string;
  text: string;
}

export interface ReaderFlag {
  section: LoveSectionKey;
  text: string;
  verdict: string;
  reason: string;
}

const collectLabeled = (
  value: unknown,
  key: string,
  out: { label: string; text: string; key: string }[]
): void => {
  if (READER_SKIP.has(key)) return;
  if (typeof value === "string") {
    const label = FIELD_LABEL[key] ?? "본문";
    const texts = WHOLE_FIELDS.has(key)
      ? [value.trim()]
      : value
          .split(/(?<=[.!?])\s+/)
          .map((t) => t.trim())
          .filter(Boolean);
    texts.forEach((text) => out.push({ label, text, key }));
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((v) => collectLabeled(v, key, out));
    return;
  }
  if (value && typeof value === "object") {
    Object.entries(value).forEach(([k, v]) => collectLabeled(v, k, out));
  }
};

const READER_SYSTEM = `자미두수를 전혀 모르는 20~30대 독자가 휴대폰으로 연애 운세를 위에서부터 한 번 읽는다고 생각하고 판정해요. 항목은 화면에 나오는 순서이고, 제목·소제목·대사는 바로 앞뒤 본문과 같이 읽어요.
- clear: 앞뒤와 같이 읽으면 어떤 상황에서 무슨 일이 생기는지 바로 알아요. 제목이 짧아 결론을 다 말하지 않아도, 본문과 이어지면 clear예요.
- vague: 앞뒤와 같이 읽어도 비유, 새로 지은 말, 두 가지를 한 문장에 맞붙인 말, 빠진 목적어 때문에 무슨 뜻인지 바로 안 잡혀요.
- no_context: 앞뒤와 같이 읽어도 왜 이 말이 나오는지 몰라요.
clear가 아닌 항목만 flags에 넣고, reason에 어느 말이 왜 안 통하는지 한 문장으로 써요. 다 clear면 flags는 빈 배열이에요.`;

const READER_SCHEMA: GeminiResponseSchema = {
  type: "object",
  properties: {
    flags: {
      type: "array",
      items: objectOf({
        id: { type: "integer" },
        verdict: { type: "string", enum: ["vague", "no_context"] },
        reason: STRING,
      }),
    },
  },
  required: ["flags"],
};

/**
 * 화면에서 글 바로 위에 나가는 엔진 제목을 판정 입력에도 붙인다. v2 1회차에서 판정이
 * 나이대별 계절 본문을 "어떤 10년인지 모르겠다"로 걸렀는데, 화면에는 바로 위에
 * "24~33세 봄"이 나간다. 화면과 같은 맥락에서 판정하게 한다.
 */
const withScreenLabels = (
  results: Partial<Record<LoveSectionKey, Record<string, unknown>>>,
  sheet: LoveFactSheet,
  picked?: PickedPlace[]
): Partial<Record<LoveSectionKey, Record<string, unknown>>> => {
  const out = { ...results };
  const skinship = out.love_skinship;
  if (skinship && Array.isArray(skinship.steps)) {
    // 화면은 "첫 만남 · 손잡기"처럼 한 줄 제목으로 붙여 보여 준다
    out.love_skinship = {
      ...skinship,
      steps: (skinship.steps as Record<string, unknown>[]).map(
        ({ timing, moment, ...rest }) => ({
          heading: [timing, moment].filter(Boolean).join(" · "),
          ...rest,
        })
      ),
    };
  }
  const places = out.love_places;
  if (places && Array.isArray(places.places)) {
    out.love_places = {
      ...places,
      places: (places.places as Record<string, unknown>[]).map((p, i) => ({
        heading: picked?.[i]
          ? `${i + 1}번 장소: ${picked[i].place.area} ${picked[i].place.name}`
          : `${i + 1}번 장소: ${sheet.places[i]?.place ?? ""}`,
        ...p,
      })),
    };
  }
  return out;
};

export const judgeLoveReadability = async (
  rawResults: Partial<Record<LoveSectionKey, Record<string, unknown>>>,
  sheet?: LoveFactSheet,
  places?: PickedPlace[]
): Promise<ReaderFlag[]> => {
  const results = sheet
    ? withScreenLabels(rawResults, sheet, places)
    : rawResults;
  const entries: ReaderEntry[] = [];
  const blocks: string[] = [];
  for (const [section, parsed] of Object.entries(results)) {
    const key = section as LoveSectionKey;
    const items: { label: string; text: string; key: string }[] = [];
    collectLabeled(parsed, "", items);
    // 화면에서는 섹션 제목이 맨 위에 온다 (생성 순서는 맨 끝)
    items.sort(
      (x, y) => Number(y.key === "headline") - Number(x.key === "headline")
    );
    const lines = items.map((item) => {
      const entry = { id: entries.length + 1, section: key, ...item };
      entries.push(entry);
      return `[${entry.id}] (${item.label}) ${item.text}`;
    });
    blocks.push(`## ${SECTION_NAME[key]}\n${lines.join("\n")}`);
  }
  const response = await chatCompletion(
    [
      { role: "system", content: READER_SYSTEM },
      { role: "user", content: blocks.join("\n\n") },
    ],
    { responseSchema: READER_SCHEMA }
  );
  const { flags = [] } = parseJsonResponse<{
    flags?: { id: number; verdict: string; reason: string }[];
  }>(response);
  return flags.flatMap((f) => {
    const entry = entries.find((e) => e.id === f.id);
    return entry
      ? [
          {
            section: entry.section,
            text: entry.text,
            verdict: f.verdict,
            reason: f.reason,
          },
        ]
      : [];
  });
};

// ------------------------------------------------------------
// 맥락 판정 (측정용). 사용자 확인(2026-11-30)에서 "장면과 대사가 안 맞는다", "밥 사준다는데
// 피곤했다는 말이 왜 나오나" 같은 지적이 나와, 문단·대사 단위로 맥락이 맞는지 따로 잰다.
// 판정 모델이 생성 모델과 달라도 수치는 방향 참고치다.
// ------------------------------------------------------------

export type CoherenceFlagType =
  | "voice_mismatch"
  | "reason_mismatch"
  | "subject_confusion"
  | "contradiction"
  | "label_mismatch";

export interface CoherenceFlag {
  section: LoveSectionKey;
  type: CoherenceFlagType;
  text: string;
  reason: string;
}

const COHERENCE_SYSTEM = `연애 운세 결과를 화면 순서대로 읽으며, 앞뒤 맥락이 맞지 않는 곳만 찾아요. 항목마다 [번호] (종류) 글이 있어요. "대사"는 바로 앞 장면에 이어지는 말이에요. "소제목"·"제목"은 바로 뒤 본문의 제목이에요.
- voice_mismatch: 대사가 바로 앞 장면에서 방금 일어난 일에 대한 말이 아니거나, 장면에 없던 사정·일정·사실을 새로 꺼내요.
- reason_mismatch: 문단 끝의 이유 문장(~편이라, ~라서, ~성향이라)이 그 문단의 행동을 설명하지 못하고, 다른 이야기의 성격을 끌어와요.
- subject_confusion: 누가 하는 행동인지(나인지 상대인지) 헷갈려요.
- contradiction: 같은 결과의 다른 곳에서 한 말과 반대예요.
- label_mismatch: 제목이나 소제목이 바로 뒤 본문 내용과 맞지 않아요.
어색하지만 뜻이 통하는 것은 넣지 마세요. 해당하는 항목만 flags에 넣고 reason에 무엇이 왜 안 맞는지 한 문장으로 써요. 없으면 빈 배열이에요.`;

const COHERENCE_SCHEMA: GeminiResponseSchema = {
  type: "object",
  properties: {
    flags: {
      type: "array",
      items: objectOf({
        id: { type: "integer" },
        type: {
          type: "string",
          enum: [
            "voice_mismatch",
            "reason_mismatch",
            "subject_confusion",
            "contradiction",
            "label_mismatch",
          ],
        },
        reason: STRING,
      }),
    },
  },
  required: ["flags"],
};

const COHERENCE_LABEL: Record<string, string> = {
  ...FIELD_LABEL,
  voice: "대사 (그 사람이 한 말, 화면에 '그 사람 · '이 붙음)",
  partnerVoice: "대사 (상대가 한 말, 화면에 '상대 · '가 붙음)",
  catchphrase: "대사 (그 사람 말버릇)",
  personality: "상대 프로필: 성격",
  firstDate: "상대 프로필: 첫 데이트",
  withMe: "상대 프로필: 나랑 있을 때",
  item: "항목",
  cardName: "싸울 때 꺼내는 카드 이름 (섹션 맨 위 배지)",
  cardWord: "카드 앞면 낱말 (카드 그림 안)",
  stage: "소제목",
  moment: "소제목",
  timing: "소제목",
};

export const judgeLoveCoherence = async (
  rawResults: Partial<Record<LoveSectionKey, Record<string, unknown>>>,
  sheet: LoveFactSheet,
  places?: PickedPlace[]
): Promise<CoherenceFlag[]> => {
  const results = withScreenLabels(rawResults, sheet, places);
  const entries: { id: number; section: LoveSectionKey; text: string }[] = [];
  const blocks: string[] = [];
  const walk = (
    section: LoveSectionKey,
    value: unknown,
    key: string,
    lines: string[]
  ): void => {
    if (key === "judgment" || key === "year") return;
    if (typeof value === "string") {
      const id = entries.length + 1;
      entries.push({ id, section, text: value });
      lines.push(`[${id}] (${COHERENCE_LABEL[key] ?? "본문"}) ${value}`);
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((v) => walk(section, v, key, lines));
      return;
    }
    if (value && typeof value === "object") {
      // 화면처럼 제목을 먼저 읽는다
      const pairs = Object.entries(value).sort(
        ([a], [b]) => Number(b === "headline") - Number(a === "headline")
      );
      pairs.forEach(([k, v]) => walk(section, v, k, lines));
    }
  };
  for (const [section, parsed] of Object.entries(results)) {
    const key = section as LoveSectionKey;
    const lines: string[] = [];
    walk(key, parsed, "", lines);
    blocks.push(`## ${SECTION_NAME[key]}\n${lines.join("\n")}`);
  }
  const response = await chatCompletion(
    [
      { role: "system", content: COHERENCE_SYSTEM },
      { role: "user", content: blocks.join("\n\n") },
    ],
    { responseSchema: COHERENCE_SCHEMA }
  );
  const { flags = [] } = parseJsonResponse<{
    flags?: { id: number; type: CoherenceFlagType; reason: string }[];
  }>(response);
  return flags.flatMap((f) => {
    const entry = entries.find((e) => e.id === f.id);
    return entry
      ? [
          {
            section: entry.section,
            type: f.type,
            text: entry.text,
            reason: f.reason,
          },
        ]
      : [];
  });
};

/** 화면 순서. 1장은 솔로면 운명의 상대, 연애 중·기혼이면 우리 둘 */
export const loveSectionsFor = (frame: LoveFrame): LoveSectionKey[] => [
  frame === "solo" ? "love_partner" : "love_us",
  "love_seasons",
  "love_places",
  "love_some",
  "love_skinship",
  "love_conflict",
  "love_manual",
  "love_prescription",
];

export interface LoveInterpretation {
  sheet: LoveFactSheet;
  frame: LoveFrame;
  /** 인연 지도·데이트 지도: 명반으로 정한 지역과 실제 장소 (글도 이 장소로 쓴다) */
  map: { region: LovePlaceRegion; places: PickedPlace[] };
  sections: Partial<Record<LoveSectionKey, Record<string, unknown>>>;
  /** 섹션 사이 반복 검사: 첫 생성에서 걸린 구절, 재생성 뒤 남은 구절 */
  repeats: {
    first: Partial<Record<LoveSectionKey, string[]>>;
    remaining: Partial<Record<LoveSectionKey, string[]>>;
  };
  /** 실험(사실 해석 방식)일 때만: 넘긴 명반 사실과 대운 우선 시기 */
  factsContext?: LoveFactsContext;
  /** 편집 단계를 켰을 때만: 편집 전 초안과 편집 목록 */
  polish?: {
    draft: Partial<Record<LoveSectionKey, Record<string, unknown>>>;
    edits: PolishEdit[];
    picked: Partial<Record<LoveSectionKey, number>>;
  };
}

export const buildLoveSheet = (chart: ZiweiChart, now: number): LoveFactSheet =>
  buildLoveFactSheet(chart, {
    birthYear: Number(chart.input.birthDate.slice(0, 4)),
    now,
    dayun: calculateDayun(chart),
  });

export interface LoveGenerateOptions {
  /** "facts": 명반 사실 해석 방식 + 대운 우선 시기 (실험) */
  engine?: "v2" | "facts";
  /** 생성 뒤 편집 단계: 기계 티가 나는 구간만 찾아 고친다 (실험, love-polish.ts) */
  polish?: boolean;
}

/** 사실 방식의 시기를 v2 타임라인 모양으로 옮긴다 (스키마의 시즌 칸 수가 여기서 나온다) */
const withV3Timeline = (
  sheet: LoveFactSheet,
  timeline: LoveSeasonV3Timeline
): LoveFactSheet => ({
  ...sheet,
  timeline: {
    ...sheet.timeline,
    years: timeline.years.map((y) => ({
      year: y.year,
      age: y.age,
      kind: y.kind === "rest" ? "rest" : y.kind === "none" ? "none" : "season",
      stars: y.stars,
      mature: y.mature,
      // 화면은 첫 근거만 보여 준다: 점수가 큰 근거부터
      reasons: [...y.basis]
        .filter((b) => b.point > 0 && b.code)
        .sort((a, b) => b.point - a.point)
        .flatMap((b) => (b.code ? [b.code] : [])),
    })),
  },
});

export const generateLoveInterpretation = async (
  chart: ZiweiChart,
  guest: LoveGuest,
  now: number = Date.now(),
  options: LoveGenerateOptions = {}
): Promise<LoveInterpretation> => {
  const factsMode = options.engine === "facts";
  const factsContext: LoveFactsContext | undefined = factsMode
    ? {
        facts: buildLoveChartFacts(chart).facts,
        timeline: buildLoveSeasonTimelineV3(
          chart,
          calculateDayun(chart),
          Number(chart.input.birthDate.slice(0, 4)),
          now
        ),
      }
    : undefined;
  const baseSheet = buildLoveSheet(chart, now);
  const sheet = factsContext
    ? withV3Timeline(baseSheet, factsContext.timeline)
    : baseSheet;
  const frame = loveFrameOf(guest);
  const order = loveSectionsFor(frame);
  const seed = loveMapSeedOf(chart.input);
  const region = pickLoveRegion(seed);
  const picked = pickLovePlaces(sheet.places, region, seed);

  const results = await Promise.all(
    order.map((key) =>
      factsContext
        ? requestFactsSection(key, sheet, guest, picked, factsContext)
        : requestSection(key, sheet, guest, picked)
    )
  );
  const byKey: Partial<Record<LoveSectionKey, SectionResult>> =
    Object.fromEntries(order.map((key, i) => [key, results[i]]));
  const parsedOf = () =>
    Object.fromEntries(
      order.map((key) => [key, byKey[key]?.parsed])
    ) as Partial<Record<LoveSectionKey, Record<string, unknown>>>;

  // 섹션 사이 반복(코드 검사)에 걸린 섹션만 한 번 다시 쓴다.
  // 독자 판정은 생성 단계에 넣지 않는다: 판정 모델이 생성 모델과 같고, 4회차 실측에서
  // 재생성 뒤 걸린 문장이 4 → 6으로 줄지 않았다. 측정용으로만 쓴다(judgeLoveReadability).
  const first = findRepeats(order, parsedOf(), sheet);
  const feedbackFor = (key: LoveSectionKey): string | undefined =>
    first[key] ? repeatFeedback(first[key] ?? []) : undefined;
  const retryKeys = order.filter((key) => feedbackFor(key));
  const retried = await Promise.all(
    retryKeys.map((key) => {
      const prev = byKey[key];
      if (!prev) return Promise.resolve(undefined);
      return runSection(
        key,
        sheet,
        guest,
        [
          ...prev.messages,
          { role: "assistant", content: prev.response },
          { role: "user", content: feedbackFor(key) ?? "" },
        ],
        factsMode
      );
    })
  );
  retryKeys.forEach((key, i) => {
    const result = retried[i];
    if (result) byKey[key] = result;
  });
  const remaining = findRepeats(order, parsedOf(), sheet);
  const draft = parsedOf();
  const polished = options.polish
    ? await polishLoveSections(draft, {
        ...loveValidatorFor(),
        skipKeys: ["basis"],
      })
    : undefined;

  return {
    sheet,
    frame,
    map: { region, places: picked },
    sections: polished?.sections ?? draft,
    ...(polished
      ? {
          polish: { draft, edits: polished.edits, picked: polished.picked },
        }
      : {}),
    repeats: { first, remaining },
    ...(factsContext ? { factsContext } : {}),
  };
};
