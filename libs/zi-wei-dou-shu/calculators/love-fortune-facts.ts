import {
  CONFLICT_ANTIDOTE,
  CONFLICT_CARD_LABEL,
  EXPRESSION_WEIGHT,
  LOVE_LABELS,
  LOVE_QUADRANT,
  LOVE_TYPE_RARITY,
  LOVE_TYPES,
  PARTNER_LOOK,
  PARTNER_LOOK_PEACH,
  PARTNER_LOOK_SIHUA,
  PEACH_PLACE,
  PEACH_PLACE_TYPE,
  PEACH_STARS,
  QUADRANT_HABIT,
  SHA_CONFLICT,
  SKINSHIP_WEIGHT,
  SPEED_WEIGHT,
  STAR_CONFLICT_CARD,
  STAR_LOVE_REASON,
} from "../constants/lifetime-facts/love-deep-facts";
import type {
  ConflictCard,
  LovePlaceType,
  LoveType,
  PeachKind,
} from "../constants/lifetime-facts/love-deep-facts";
import { PARTNER_RULES } from "../constants/lifetime-facts/partner";
import {
  LOVE_INNER_NEED,
  LOVE_PERSON_CUES,
  LOVE_SELF_CUES,
} from "../constants/lifetime-facts/love-section-cues";
import type {
  LovePersonCue,
  LoveSelfCues,
} from "../constants/lifetime-facts/love-section-cues";
import type { PalaceName } from "../constants/palaces";
import type { MainStarName } from "../constants/stars";
import type { BranchIndex, Palace, ZiweiChart } from "../types";

import type { DayunResult } from "./dayun";
import { getEffectiveMainStars } from "./empty-palace";
import {
  buildLifetimeClaims,
  buildStarPalaceMap,
  calculateFlyingSihua,
} from "./lifetime-facts";
import type { FortuneClaim } from "./lifetime-facts";
import { buildLoveSeasonTimeline } from "./love-seasons";
import type { LoveSeasonTimeline } from "./love-seasons";
import { calculateHongluan, calculateTianxi } from "./minor-stars";

// ============================================================
// 연애 운세(딥다이브) 사실 시트. 설계: specs/love-fortune.md
// 엔진이 라벨·좌표·게이지·카드·시즌을 정하고, LLM은 설명만 쓴다.
// ============================================================

/** 축 값 (0~100, 50 = 평균) */
export interface LoveAxis {
  score: number;
  /** 엔진이 정한 쉬운 말 (모델이 숫자를 다시 해석하지 않게 그대로 넘긴다) */
  text: string;
  /** 쉬운 말 근거 (별·궁 이름 없음) */
  reasons: string[];
}

export interface LovePeach {
  star: string;
  kind: PeachKind;
  reading: string;
  palace: string;
  place: string;
}

/** 인연 지도 한 칸: 도화성이 앉은 자리 → 장소 유형. 실제 장소는 활동 지역을 고른 뒤 정한다 */
export interface LovePlaceSlot {
  type: LovePlaceType;
  kind: PeachKind;
  /** 그 자리의 쉬운 말 (PEACH_PLACE) */
  place: string;
  /** 그 설렘의 쉬운 말 (PEACH_STARS) */
  reading: string;
}

export interface LovePartnerLook {
  keywords: string[];
  prompt: string;
  basis: string;
}

/** 운명의 상대 재료 (부처궁 주성). 성격은 원전 「三妻妾」 근거 */
export interface LovePartnerProfile {
  traits: string[];
  role: string;
}

export type LoveQuadrantKey = keyof typeof LOVE_QUADRANT;

/** 섹션마다 "왜 그런지"를 고르는 성격 재료 (인생 운세 사실 시트의 주장 문구) */
export interface LoveTrait {
  text: string;
  /** self: 연애할 때 나 / relation: 상대·관계 / core: 타고난 성격 */
  role: "self" | "relation" | "core";
  /** 잘 통하는 면이면 true, 걸리는 면이면 false, 양면이면 undefined */
  good?: boolean;
}

export interface LoveFactSheet {
  label: string;
  /** 공유 카드·도감에 나가는 연애 유형 (명궁 주성 기준) */
  type: LoveType;
  quadrant: { key: LoveQuadrantKey; name: string };
  /** 섹션별 장면 단서 (명궁 주성) */
  selfCues?: LoveSelfCues;
  /** 처음 끌리는 사람 (부처궁 주성) */
  attract?: LovePersonCue;
  /** 오래 편한 사람 (관록궁 주성, 끌리는 사람과 같으면 복덕궁) */
  lasting?: LovePersonCue;
  /** 연애에서 속으로 바라는 것 (복덕궁 주성) */
  innerNeed?: string;
  speed: LoveAxis;
  expression: LoveAxis;
  skinship: LoveAxis;
  conflict: {
    card: ConflictCard;
    label: string;
    antidote: string;
    trigger?: string;
    reasons: string[];
  };
  peach: LovePeach[];
  /** 친구·지인이 연인이 되는 신호 */
  friendToLover: boolean;
  /** 명궁 주성 빈도(%) */
  rarity: number;
  /** 내 이상형 유형 = 부처궁 주성의 연애 유형 */
  idealType?: LoveType;
  partnerLook?: LovePartnerLook;
  partnerProfile?: LovePartnerProfile;
  /** 10년 인연 시즌 (음력 해 기준) */
  timeline: LoveSeasonTimeline;
  /** 인연 지도 칸 (최대 3개, 오래 가는 설렘 먼저) */
  places: LovePlaceSlot[];
  /** 매력이 켜지는 자리: 오래 보는 자리 비율(%), 나머지는 첫눈에 반하는 자리 */
  charmLasting: number;
  /** 처방 재료 세 가지 (섹션마다 다른 재료에서 하나씩) */
  prescription: { habit: string; place: string; need?: string };
  /** 연애 성격: 인연 영역 주장 전부 + 성격 영역에서 센 주장 */
  traits: LoveTrait[];
}

/** 인연 주장은 연애 얘기라 다 넣고, 성격 주장은 센 것만 더한다 */
const CORE_TRAIT_COUNT = 3;

const toTrait = (claim: FortuneClaim): LoveTrait => ({
  text: claim.topic,
  role:
    claim.section === "core"
      ? "core"
      : claim.id.startsWith("love:self:")
        ? "self"
        : "relation",
  ...(claim.direction === "mixed"
    ? {}
    : { good: claim.direction === "positive" }),
});

const collectTraits = (claims: Record<string, FortuneClaim[]>): LoveTrait[] => {
  const core = [...(claims.core ?? [])]
    .sort((a, b) => b.strength - a.strength)
    .slice(0, CORE_TRAIT_COUNT);
  return [...(claims.relationship ?? []), ...core].map(toTrait);
};

const MAIN_STARS = new Set<string>(Object.keys(LOVE_LABELS));
const isMainStar = (name: string): name is MainStarName => MAIN_STARS.has(name);

const findPalace = (chart: ZiweiChart, name: PalaceName): Palace | undefined =>
  chart.palaces.find((p) => p.name === name);

const mainStarsOf = (palace: Palace | undefined): MainStarName[] =>
  palace
    ? getEffectiveMainStars(palace)
        .map((s) => s.name)
        .filter(isMainStar)
    : [];

const clamp = (value: number): number =>
  Math.max(5, Math.min(95, Math.round(value)));

/** 점수 → 평균 대비 쉬운 말. 50 근처도 어느 쪽인지 말해 모델이 반대로 읽지 않게 한다 */
const describeBand = (score: number, high: string, low: string): string => {
  if (score >= 75) return `평균보다 꽤 ${high} 편`;
  if (score >= 60) return `평균보다 살짝 ${high} 편`;
  if (score >= 50) return `평균 근처인데 조금 ${high} 쪽`;
  if (score > 40) return `평균 근처인데 조금 ${low} 쪽`;
  if (score > 25) return `평균보다 살짝 ${low} 편`;
  return `평균보다 꽤 ${low} 편`;
};

/** 천요: 축(丑)에서 정월, 음력 생월까지 순행 (도장본 "姚丑順行") */
export const calculateTianyao = (lunarMonth: number): BranchIndex =>
  (lunarMonth % 12) as BranchIndex;

/** 함지: 연지 삼합 기준 (신자진→유, 인오술→묘, 사유축→오, 해묘미→자) */
export const calculateXianchi = (yearBranch: BranchIndex): BranchIndex => {
  const group = yearBranch % 4;
  // 자(0)·진(4)·신(8) → 유(9), 축·사·유 → 오(6), 인·오·술 → 묘(3), 묘·미·해 → 자(0)
  const byGroup: Record<number, BranchIndex> = { 0: 9, 1: 6, 2: 3, 3: 0 };
  return byGroup[group];
};

const palaceAtBranch = (chart: ZiweiChart, branch: number) =>
  chart.palaces.find((p) => p.branch === ((branch % 12) + 12) % 12);

const hasSha = (palace: Palace | undefined, name: string): boolean =>
  !!palace?.minorStars.some((s) => s.name === name);

const starWeight = (
  stars: MainStarName[],
  weight: Record<MainStarName, number>
): number => stars.reduce((sum, s) => sum + weight[s], 0);

const collectPeach = (chart: ZiweiChart): LovePeach[] => {
  const branches: Record<string, BranchIndex> = {
    홍란: calculateHongluan(chart.lunarDate.yearBranch),
    천희: calculateTianxi(chart.lunarDate.yearBranch),
    천요: calculateTianyao(chart.lunarDate.month),
    함지: calculateXianchi(chart.lunarDate.yearBranch),
  };
  return Object.entries(branches).flatMap(([star, branch]) => {
    const palace = palaceAtBranch(chart, branch);
    const place = palace ? PEACH_PLACE[palace.name] : undefined;
    if (!palace || !place) return [];
    return [{ star, ...PEACH_STARS[star], palace: palace.name, place }];
  });
};

const NEAR_PALACES = new Set<string>(["명궁", "부처궁"]);

const PEACH_STAR_NAMES = new Set(["홍란", "천희"]);

/** 상대 인상: 주성 키워드 3개, 사화·홍란 보정이 있으면 셋째 키워드를 보정 키워드로 바꾼다 */
const buildPartnerLook = (
  star: MainStarName,
  spouseSihua: string[],
  spouse: Palace | undefined
): LovePartnerLook => {
  const base = PARTNER_LOOK[star];
  const sihua = spouseSihua.find((k) => PARTNER_LOOK_SIHUA[k]);
  const peach = spouse?.minorStars.some((m) => PEACH_STAR_NAMES.has(m.name));
  const extra = sihua
    ? PARTNER_LOOK_SIHUA[sihua]
    : peach
      ? PARTNER_LOOK_PEACH
      : undefined;
  return {
    keywords: extra
      ? [base.keywords[0], base.keywords[1], extra.keyword]
      : [...base.keywords],
    prompt: extra ? `${base.prompt}, ${extra.prompt}` : base.prompt,
    basis: base.basis,
  };
};

/** 칸이 셋보다 적으면 채우는 자리 (단둘이 걷는 곳 → 여럿이 어울리는 곳 → 맛집) */
const FALLBACK_PLACES: { palace: string; kind: PeachKind }[] = [
  { palace: "부처궁", kind: "lasting" },
  { palace: "교우궁", kind: "lasting" },
  { palace: "재백궁", kind: "short" },
];
const PLACE_SLOTS = 3;

const buildPlaceSlots = (peach: LovePeach[]): LovePlaceSlot[] => {
  const ordered = [
    ...peach.filter((p) => p.kind === "lasting"),
    ...peach.filter((p) => p.kind === "short"),
  ].map((p) => ({ palace: p.palace, kind: p.kind, reading: p.reading }));
  const slots: LovePlaceSlot[] = [];
  for (const p of [
    ...ordered,
    ...FALLBACK_PLACES.map((f) => ({ ...f, reading: "" })),
  ]) {
    const type = PEACH_PLACE_TYPE[p.palace];
    if (!type || slots.some((s) => s.type === type)) continue;
    slots.push({
      type,
      kind: p.kind,
      place: PEACH_PLACE[p.palace],
      reading: p.reading,
    });
    if (slots.length === PLACE_SLOTS) break;
  }
  return slots;
};

/**
 * 매력이 켜지는 자리. 정도화(홍란·천희) vs 편도화(천요·함지) + 명궁·부처궁의 탐랑·염정.
 * 명궁·부처궁에 앉은 별은 두 배로 센다. 20~80%로 묶어 한쪽만 나오지 않게 한다.
 */
const charmLastingOf = (
  peach: LovePeach[],
  ming: Palace | undefined,
  spouse: Palace | undefined
): number => {
  const weight = (p: LovePeach) => (NEAR_PALACES.has(p.palace) ? 2 : 1);
  const lasting = peach
    .filter((p) => p.kind === "lasting")
    .reduce((sum, p) => sum + weight(p), 0);
  const nearPeachMain = [ming, spouse].filter((p) =>
    p?.mainStars.some((m) => m.name === "탐랑" || m.name === "염정")
  ).length;
  const short =
    peach
      .filter((p) => p.kind === "short")
      .reduce((sum, p) => sum + weight(p), 0) +
    nearPeachMain * 2;
  if (lasting + short === 0) return 50;
  const ratio = Math.round(((lasting / (lasting + short)) * 100) / 10) * 10;
  return Math.max(20, Math.min(80, ratio));
};

export interface LoveFactOptions {
  birthYear: number;
  /** 지금 시각 (epoch ms). 인연 시즌의 음력 해 경계에 쓴다 */
  now: number;
  dayun: DayunResult;
}

export const buildLoveFactSheet = (
  chart: ZiweiChart,
  { birthYear, now, dayun }: LoveFactOptions
): LoveFactSheet => {
  const ming = findPalace(chart, "명궁");
  const spouse = findPalace(chart, "부처궁");
  const career = findPalace(chart, "관록궁");
  const fortune = findPalace(chart, "복덕궁");
  const [mingStar] = mainStarsOf(ming);
  const [spouseStar] = mainStarsOf(spouse);
  const [fortuneStar] = mainStarsOf(fortune);
  const lastingStar = [...mainStarsOf(career), ...mainStarsOf(fortune)].find(
    (s) => s !== spouseStar
  );
  const loveStars = [...mainStarsOf(ming), ...mainStarsOf(spouse)];
  const starPalace = buildStarPalaceMap(chart.palaces);
  const peach = collectPeach(chart);

  // 사화: 부처궁에 앉은 생년 사화, 명궁 천간 화기가 부처궁으로 가는지
  const spouseSihua = (spouse?.mainStars ?? [])
    .concat(spouse?.minorStars ?? [])
    .flatMap((s) => (s.sihua ? [s.sihua] : []));
  const flights = calculateFlyingSihua(chart, starPalace);
  const mingJiToSpouse = flights.some(
    (f) => f.from === "명궁" && f.sihua === "화기" && f.to === "부처궁"
  );
  const friendToLover = flights.some(
    (f) =>
      (f.from === "형제궁" || f.from === "교우궁") &&
      f.sihua === "화록" &&
      f.to === "부처궁"
  );

  const peachNear = peach.filter((p) => NEAR_PALACES.has(p.palace));
  const shortPeach = peach.filter(
    (p) => p.kind === "short" && p.palace !== "관록궁"
  );

  // 다가가는 속도
  const speedReasons = loveStars.map((s) => STAR_LOVE_REASON[s]);
  let speed = 50 + starWeight(loveStars, SPEED_WEIGHT);
  speed += peachNear.length * 6;
  if (spouseSihua.includes("화기")) {
    speed -= 10;
    speedReasons.push("연애 앞에서 마음을 오래 재는 편이에요");
  }
  if (mingJiToSpouse) {
    speed -= 8;
    speedReasons.push("서두르기보다 늦게 자리 잡는 연애가 맞는 편이에요");
  }
  if (peachNear.length > 0) {
    speedReasons.push("첫인상에서 설렘을 잘 일으키는 편이에요");
  }

  // 마음 표현
  const expressionReasons = loveStars.map((s) => STAR_LOVE_REASON[s]);
  let expression = 50 + starWeight(loveStars, EXPRESSION_WEIGHT);
  if (spouseSihua.includes("화권")) {
    expression += 8;
    expressionReasons.push("연애에서 주도권을 쥐려는 편이에요");
  }
  if (spouseSihua.includes("화과")) {
    expression += 6;
    expressionReasons.push("연애가 주변에 잘 드러나는 편이에요");
  }
  if (spouseSihua.includes("화기")) {
    expression -= 10;
    expressionReasons.push("서운한 걸 말보다 속으로 삭이는 편이에요");
  }

  // 스킨십 진도
  const skinshipReasons = loveStars.map((s) => STAR_LOVE_REASON[s]);
  let skinship = 50 + starWeight(loveStars, SKINSHIP_WEIGHT);
  // 짧은 설렘은 첫인상·단둘이 자리에 있을 때만 크게 본다.
  // 다른 자리까지 +10씩 더했더니 2회차에서 77 → 87로 튀었다.
  const shortNear = shortPeach.filter((p) => NEAR_PALACES.has(p.palace));
  skinship += shortNear.length * 8 + (shortPeach.length - shortNear.length) * 3;
  if (shortPeach.length > 0) {
    skinshipReasons.push(
      "끌림이 생기면 마음보다 몸이 먼저 가까워지는 편이에요"
    );
  }
  skinship += peachNear.length * 5;
  if (spouseSihua.includes("화기")) {
    skinship -= 8;
    skinshipReasons.push("가까워지기 전에 한 번 더 확인하고 싶어 해요");
  }

  // 갈등 카드: 부처궁 살성 → 명궁 살성 → 부처궁 주성 → 명궁 주성
  const sha =
    Object.keys(SHA_CONFLICT).find((s) => hasSha(spouse, s)) ??
    Object.keys(SHA_CONFLICT).find((s) => hasSha(ming, s));
  const cardStar = spouseStar ?? mingStar;
  const card: ConflictCard = sha
    ? SHA_CONFLICT[sha].card
    : cardStar
      ? STAR_CONFLICT_CARD[cardStar]
      : "담쌓기";
  const conflictReasons = [
    ...(sha ? [SHA_CONFLICT[sha].reason] : []),
    ...(cardStar ? [STAR_LOVE_REASON[cardStar]] : []),
    ...(spouseSihua.includes("화기")
      ? ["연애에서 서운함이 쌓이기 쉬운 편이에요"]
      : []),
  ];

  const timeline = buildLoveSeasonTimeline(chart, dayun, birthYear, now);

  const speedScore = clamp(speed);
  const expressionScore = clamp(expression);
  const quadrantKey: LoveQuadrantKey =
    speedScore >= 50
      ? expressionScore >= 50
        ? "fastShow"
        : "fastHold"
      : expressionScore >= 50
        ? "slowShow"
        : "slowHold";
  const innerNeed = fortuneStar ? LOVE_INNER_NEED[fortuneStar] : undefined;
  const meetPlace =
    peach.find((p) => p.kind === "lasting")?.place ??
    peach[0]?.place ??
    PEACH_PLACE.교우궁;

  return {
    rarity: LOVE_TYPE_RARITY[mingStar ?? "천동"],
    ...(spouseStar
      ? {
          idealType: LOVE_TYPES[spouseStar],
          partnerLook: buildPartnerLook(spouseStar, spouseSihua, spouse),
          partnerProfile: {
            traits: PARTNER_RULES[spouseStar].traits,
            role: PARTNER_RULES[spouseStar].role,
          },
        }
      : {}),
    timeline,
    places: buildPlaceSlots(peach),
    charmLasting: charmLastingOf(peach, ming, spouse),
    label: mingStar ? LOVE_LABELS[mingStar] : LOVE_LABELS.천동,
    type: mingStar ? LOVE_TYPES[mingStar] : LOVE_TYPES.천동,
    quadrant: { key: quadrantKey, name: LOVE_QUADRANT[quadrantKey] },
    ...(mingStar ? { selfCues: LOVE_SELF_CUES[mingStar] } : {}),
    ...(spouseStar ? { attract: LOVE_PERSON_CUES[spouseStar] } : {}),
    ...(lastingStar ? { lasting: LOVE_PERSON_CUES[lastingStar] } : {}),
    ...(innerNeed ? { innerNeed } : {}),
    speed: {
      score: speedScore,
      text: describeBand(speedScore, "빨리 다가가는", "천천히 다가가는"),
      reasons: [...new Set(speedReasons)],
    },
    expression: {
      score: expressionScore,
      text: describeBand(expressionScore, "드러내는", "속에 담는"),
      reasons: [...new Set(expressionReasons)],
    },
    skinship: {
      score: clamp(skinship),
      text: describeBand(clamp(skinship), "빠른", "느긋한"),
      reasons: [...new Set(skinshipReasons)],
    },
    conflict: {
      card,
      label: CONFLICT_CARD_LABEL[card],
      antidote: CONFLICT_ANTIDOTE[card],
      ...(mingStar
        ? { trigger: LOVE_SELF_CUES[mingStar].conflictTrigger }
        : {}),
      reasons: conflictReasons,
    },
    peach,
    friendToLover,
    prescription: {
      habit: QUADRANT_HABIT[quadrantKey],
      place: meetPlace,
      ...(innerNeed ? { need: innerNeed } : {}),
    },
    traits: collectTraits(buildLifetimeClaims(chart, starPalace)),
  };
};
