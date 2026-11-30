import type {
  LoveAxis,
  LoveFactSheet,
  LoveTrait,
} from "@/libs/zi-wei-dou-shu/calculators/love-fortune-facts";
import type {
  LoveSeasonReason,
  LoveSeasonYear,
} from "@/libs/zi-wei-dou-shu/calculators/love-seasons";
import { SOME_TURN } from "@/libs/zi-wei-dou-shu/constants/lifetime-facts/love-deep-facts";
import type { PickedPlace } from "@/libs/fortune/love-map";
import type { LovePersonCue } from "@/libs/zi-wei-dou-shu/constants/lifetime-facts/love-section-cues";

// ============================================================
// 연애 운세 KO 데이터 블록. 별·궁 이름 없이 쉬운 말 재료만 넘긴다.
// 섹션마다 그 섹션 재료만 넘긴다. 공통 블록을 모든 섹션에 넣었더니 같은 장면이
// 8섹션 내내 되풀이됐다(1회차 실측).
// ============================================================

export type LoveRelationshipStatus =
  | "solo"
  | "dating"
  | "married"
  | "divorced"
  | "custom";

export interface LoveGuest {
  gender: "male" | "female";
  age: number;
  relationshipStatus: LoveRelationshipStatus;
  relationshipStatusCustom?: string;
  currentYear: number;
}

const STATUS_LABEL: Record<LoveRelationshipStatus, string> = {
  solo: "솔로",
  dating: "연애 중",
  married: "기혼",
  divorced: "이혼 후 지금은 혼자",
  custom: "직접 입력",
};

/**
 * 연애 상태별 장면 틀. 1회차에서 솔로에게 "선물을 못 알아볼 때", "늘 가던 집 데이트"가
 * 나와 상태마다 장면이 일어나는 때를 못 박는다.
 */
const STATUS_FRAME: Record<
  Exclude<LoveRelationshipStatus, "custom">,
  string
> = {
  solo: "지금 사귀는 사람이 없어요. 장면은 누군가를 처음 만나 가까워지는 과정, 아직 사귀기 전의 일이에요.",
  dating: "지금 만나는 사람이 있어요. 장면은 지금 연인과 생기는 일로 써요.",
  married:
    "배우자가 있어요. 장면은 배우자와 지내는 생활에서 생기는 일로 쓰고, 새 인연 대신 지금 관계를 새롭게 하는 쪽으로 써요.",
  divorced:
    "이혼 후 지금은 혼자예요. 장면은 다시 누군가와 가까워질 때 생기는 일로 쓰고, 지금부터의 이야기에 집중해요.",
};

const GENDER_LABEL = { male: "남성", female: "여성" } as const;

/**
 * 나이는 나이대로 넘긴다. "만 23세"를 넘기면 모델이 "만 24세", "24세가"처럼 문장에 옮겨
 * 거의 매 회차 첫 시도에서 검사에 걸렸다(7~13회차).
 */
const ageBand = (age: number): string => {
  const decade = Math.floor(age / 10) * 10;
  const rest = age % 10;
  const part = rest <= 3 ? "초반" : rest <= 6 ? "중반" : "후반";
  return `${decade}대 ${part}`;
};

export const formatGuestKo = (guest: LoveGuest): string => {
  const status =
    guest.relationshipStatus === "custom"
      ? (guest.relationshipStatusCustom ?? "솔로")
      : STATUS_LABEL[guest.relationshipStatus];
  const frame =
    guest.relationshipStatus === "custom"
      ? `연애 상태를 직접 "${status}"라고 적었어요. 장면을 이 상태에 맞추세요.`
      : STATUS_FRAME[guest.relationshipStatus];
  return [
    "## 명반 주인 정보 (장면을 고르는 배경으로 쓰세요)",
    `- ${GENDER_LABEL[guest.gender]}, ${ageBand(guest.age)}`,
    `- 연애 상태: ${status}`,
    `- 장면 틀: ${frame}`,
  ].join("\n");
};

/**
 * 연애 성격. 섹션마다 why 칸과 장면의 이유를 여기서 고른다.
 * 같은 명반 6개 비교에서 연애 운세는 인생 운세보다 "왜 그런지"(2.65 vs 3.17)와
 * "내 얘기 같은가"(2.79 vs 3.08)가 낮았다. 단서만 넘기고 성격·이유는 안 넘긴 탓이다.
 */
/** 그 역할의 성격이 없는 명반(빈 궁 등)은 전체 목록을 넘긴다 */
const pickTraits = (
  traits: LoveTrait[],
  roles: readonly LoveTrait["role"][]
): LoveTrait[] => {
  const picked = traits.filter((trait) => roles.includes(trait.role));
  return picked.length > 0 ? picked : traits;
};

/**
 * 연애 중·기혼에게 바람으로 읽히는 성격 문구를 바꾼다. 같은 뜻(인기·다정함이 넓게 감)은 두고
 * "새 사람에게 마음이 간다"는 말만 뺀다. v2 3·4회차 기혼 명반에서 이 성격이 언제 섹션에
 * "새로운 사람에게 쉽게 마음이 가는 듯 보이면"으로 두 번 연속 나왔다 (설계 원칙 P3: 불안을 미끼로 쓰지 않음).
 */
const TOGETHER_TRAIT_REWRITE: [string, string][] = [
  ["새로운 사람에게 쉽게 마음이 가서", "다정함이 여러 사람에게 고루 가서"],
];

const traitText = (text: string, together: boolean): string =>
  together
    ? TOGETHER_TRAIT_REWRITE.reduce(
        (t, [from, to]) => t.replace(from, to),
        text
      )
    : text;

export const formatTraitsKo = (
  sheet: LoveFactSheet,
  roles: readonly LoveTrait["role"][],
  together = false
): string =>
  [
    "## 연애 성격 (명반에서 나온 성격이에요)",
    ...pickTraits(sheet.traits, roles).map((trait) => {
      const side =
        trait.good === undefined
          ? "양면"
          : trait.good
            ? "잘 통하는 면"
            : "걸리는 면";
      return `- (${side}) ${traitText(trait.text, together)}`;
    }),
  ].join("\n");

const axisLine = (name: string, axis: LoveAxis): string =>
  `- ${name}: ${axis.score}/100, ${axis.text}이에요 (이 말 그대로 써요)`;

const reasonsLine = (axis: LoveAxis): string =>
  `  왜 그런지: ${axis.reasons.join(" / ")}`;

export const formatSomeKo = (sheet: LoveFactSheet): string =>
  [
    "## 썸 단계 재료",
    axisLine("다가가는 속도", sheet.speed),
    ...(sheet.selfCues
      ? [
          `- 첫 연락 단서: ${sheet.selfCues.some.contact}`,
          `- 답장 기다릴 때 단서: ${sheet.selfCues.some.waiting}`,
          `- 세 번째 만남 단서: ${sheet.selfCues.some.third}`,
        ]
      : []),
    `- 마무리 한 줄 방향 (평소와 반대로 해 볼 것): ${sheet.speed.score >= 50 ? SOME_TURN.fast : SOME_TURN.slow}`,
  ].join("\n");

export const formatSkinshipKo = (sheet: LoveFactSheet): string =>
  [
    "## 스킨십 진도 재료",
    axisLine("진도 속도", sheet.skinship),
    reasonsLine(sheet.skinship),
    "- 비교 기준: 첫 키스까지 '세 번째 만남 이내'가 가장 많아요(국내 조사 36.6%). 첫 만남도 13.2%예요.",
    ...(sheet.selfCues
      ? [
          `- 먼저 다가가는 방식 단서: ${sheet.selfCues.skinship.move}`,
          `- 마음을 표현하는 방식 단서: ${sheet.selfCues.skinship.express}`,
        ]
      : []),
    axisLine("마음 표현", sheet.expression),
  ].join("\n");

export const formatConflictKo = (sheet: LoveFactSheet): string =>
  [
    "## 싸울 때 꺼내는 카드 (엔진이 정함)",
    `- 카드: ${sheet.conflict.label}`,
    ...(sheet.conflict.trigger
      ? [`- 틀어지는 순간 단서: ${sheet.conflict.trigger}`]
      : []),
    `- 왜 그 카드인지: ${sheet.conflict.reasons.join(" / ")}`,
    `- 해독제 재료: ${sheet.conflict.antidote}`,
  ].join("\n");

/** 연애 중·기혼이면 1~3장을 "우리 둘 / 관계 시즌 / 데이트 지도"로 쓴다 (specs/love-fortune-v2.md §3-A) */
export const isTogether = (guest: LoveGuest): boolean =>
  guest.relationshipStatus === "dating" ||
  guest.relationshipStatus === "married";

/**
 * 인생 운세와 같이 쓰는 상대 역할 문구(PARTNER_RULES)에서 연애 운세 검사가 막는 말만 바꾼다.
 * v2 2회차: 자미 역할 "관계의 중심을 잡고"가 체크리스트 칸에 그대로 옮겨져 재생성 뒤에도 남았다.
 */
const loveRole = (role: string): string =>
  role.replace("관계의 중심을 잡고", "중요한 일에 방향을 정하고");

const partnerWord = (guest: LoveGuest): string =>
  guest.relationshipStatus === "married" ? "배우자" : "연인";

/**
 * 사람 재료. 말투 참고 문장(LovePersonCue.voice)은 넘기지 않는다. "분위기만 가져와 새로 써요"라고
 * 해도 v2-8~10에서 천동의 "오늘은 그냥 편하게 있자"가 장면과 상관없이 "오늘은 그냥 쉬자"로
 * 거듭 옮겨졌다(사용자 지적: 긴장을 풀어 주는 장면 뒤에 "쉬자"). 대사는 장면에서만 만든다.
 */
const personLines = (label: string, person: LovePersonCue): string[] => [
  `### ${label}: "${person.title}" (이름은 엔진이 정함, 화면에 따로 나가요)`,
  `- 처음 끌리는 순간 단서: ${person.spark}`,
  `- 같이 지내며 편한 이유 단서: ${person.comfort}`,
];

/** 1장 누구를 (솔로): 상대 프로필 + 이상형 유형 + 끌림 vs 오래 */
export const formatPartnerKo = (sheet: LoveFactSheet): string =>
  [
    "## 운명의 상대 재료 (연인 자리에서 나온 상대 성향)",
    ...(sheet.partnerProfile
      ? [
          `- 성향: ${sheet.partnerProfile.traits.join(", ")}`,
          `- 관계 안에서 맡는 역할: ${loveRole(sheet.partnerProfile.role)}`,
        ]
      : [
          "- 연인 자리가 비어 있어 성향 재료가 적어요. 아래 사람 재료로만 쓰세요.",
        ]),
    ...(sheet.attract
      ? [`- 첫인상 한 줄 (화면에 따로 나가요): ${sheet.attract.title}`]
      : []),
    `- 나의 다가가는 속도: ${sheet.speed.text}`,
    `- 나의 마음 표현: ${sheet.expression.text}`,
    "",
    "## 끌리는 사람과 오래 가는 사람",
    ...(sheet.attract ? personLines("처음 끌리는 사람", sheet.attract) : []),
    ...(sheet.lasting ? personLines("오래 편한 사람", sheet.lasting) : []),
  ].join("\n");

/**
 * 1장 우리 둘 (연애 중·기혼): 오래 편한 연인 체크리스트 5칸.
 * 칸마다 재료 하나에서 나온다. 첫 칸은 엔진 이름을 그대로 쓴다.
 */
export const COUPLE_CHECK_SOURCES = [
  "lasting",
  "attract",
  "need",
  "repair",
  "role",
] as const;

export const formatCouplePartnerKo = (
  sheet: LoveFactSheet,
  guest: LoveGuest
): string => {
  const who = partnerWord(guest);
  const lines: string[] = [
    `## 오래 편한 ${who} 체크리스트 재료 (다섯 칸, 칸마다 재료 하나)`,
    `- 1칸 (이 문장 그대로): ${sheet.lasting?.title ?? sheet.attract?.title ?? "할 말은 하고 그날 푸는 사람"}`,
    `- 2칸 재료 (같이 지내며 편한 이유): ${sheet.attract?.comfort ?? sheet.lasting?.comfort ?? "같이 있으면 마음이 놓임"}`,
    `- 3칸 재료 (내가 속으로 바라는 것): ${sheet.innerNeed ?? "내 마음을 먼저 물어봐 주는 것"}`,
    `- 4칸 재료 (다툰 뒤 풀리는 방식): ${sheet.conflict.antidote}`,
    `- 5칸 재료 (관계 안에서 맡아 주면 좋은 역할): ${sheet.partnerProfile ? loveRole(sheet.partnerProfile.role) : "관계의 분위기를 부드럽게 풀어 주는 사람"}`,
  ];
  return [
    ...lines,
    "",
    "## 끌렸던 모습과 오래 가게 하는 모습",
    ...(sheet.attract ? personLines("처음 끌렸던 모습", sheet.attract) : []),
    ...(sheet.lasting ? personLines("오래 가게 하는 모습", sheet.lasting) : []),
  ].join("\n");
};

/** 시즌 근거 코드 → 프롬프트용 쉬운 말 (별·궁 이름 없음) */
const SEASON_REASON_KO: Record<LoveSeasonReason, string> = {
  yearPeachOnLove: "설렘을 부르는 별이 연애 자리에 들어와요",
  hongluanOnSpouse: "진지한 인연을 뜻하는 별이 연인 자리 가까이 와요",
  yearOnSpouse: "그해가 연인 자리를 곧장 비추는 해예요",
  sihuaLuToSpouse: "연애 쪽 일이 잘 풀려요",
  sihuaQuanToSpouse: "연애에서 내가 먼저 약속을 정하고 이끌게 돼요",
  sihuaKeToSpouse: "연애가 주변에 좋게 알려져요",
  sihuaToMing: "평소보다 내 매력이 눈에 잘 띄어요",
  dayunSihuaToSpouse: "요즘 10년도 연애 쪽 일이 잘 되는 시기예요",
  peachStarInYear: "눈길을 끄는 별이 그해 가까이 있어요",
};

const seasonLine = (y: LoveSeasonYear, together: boolean): string => {
  const stars = "★".repeat(y.stars);
  const mature = y.mature
    ? " / 50세 이후라 새 만남보다 곁에 있는 사람과 편안해지는 해로 써요"
    : "";
  if (y.kind === "rest") {
    return together
      ? `- ${y.year}년 쉬는 해 (부딪히기 쉬운 해): 연인 자리가 막히는 해라 서운함이 쌓이기 쉬워요`
      : `- ${y.year}년 쉬는 해: 연인 자리가 막히는 해라 연애에 마음 쓰면 지치기 쉬워요`;
  }
  return `- ${y.year}년 ${stars}: ${y.reasons.map((r) => SEASON_REASON_KO[r]).join(" / ")}${mature}`;
};

/** 2장 언제: 10년 인연(관계) 시즌 */
export const formatSeasonsKo = (
  sheet: LoveFactSheet,
  guest: LoveGuest
): string => {
  const together = isTogether(guest);
  const marked = sheet.timeline.years.filter((y) => y.kind !== "none");
  return [
    together
      ? "## 앞으로 10년 관계 시즌 (엔진 계산, 연도와 별 개수는 그대로 써요. 시즌 = 둘 사이가 깊어지는 해)"
      : "## 앞으로 10년 인연 시즌 (엔진 계산, 연도와 별 개수는 그대로 써요. 시즌 = 인연이 열리는 해)",
    ...(marked.length
      ? marked.map((y) => seasonLine(y, together))
      : ["- 10년 안에 두드러진 시즌 없음"]),
    ...(sheet.timeline.inSeasonNow
      ? [`- 지금(${sheet.timeline.years[0]?.year}년)이 시즌이에요`]
      : []),
  ].join("\n");
};

/**
 * 장소 유형마다 지도에 찍힐 수 있는 실제 장소의 종류 (libs/fortune/love-places.ts 목록 기준).
 * v2 로컬 확인: 문화 공간 칸에 "서가에서 같은 책을 집어" 장면을 썼는데 지도에는 미술관이 찍혔다.
 * 어느 종류가 와도 맞는 장면을 쓰게 종류를 같이 넘긴다.
 */
/** 3장 어디서: 인연 지도(솔로) / 데이트 지도(연애 중·기혼). 실제 장소 이름은 화면이 붙인다 */
export const formatPlacesKo = (
  sheet: LoveFactSheet,
  guest: LoveGuest,
  picked: PickedPlace[]
): string => {
  const together = isTogether(guest);
  return [
    together
      ? "## 데이트 지도 (명반으로 정한 실제 장소, 화면에 장소 이름이 따로 나가요)"
      : "## 인연 지도 (명반으로 정한 실제 장소, 화면에 장소 이름이 따로 나가요)",
    ...picked.map(
      ({ slot, place }, i) =>
        `- ${i + 1}칸: ${place.name} (${place.area}) / ${slot.kind === "lasting" ? (together ? "편하게 오래 머무는 데이트" : "오래 가는 설렘") : together ? "설렘을 다시 켜는 데이트" : "짧게 타오르는 설렘"}${slot.reading ? ` / 어떤 사이: ${slot.reading}` : ""}`
    ),
    "",
    "## 매력이 켜지는 자리 (엔진 계산, 숫자는 화면에 따로 나가요)",
    together
      ? `- 익숙한 일상 ${sheet.charmLasting}% / 처음 해 보는 일 ${100 - sheet.charmLasting}%`
      : `- 오래 보는 자리 ${sheet.charmLasting}% / 첫눈에 반하는 자리 ${100 - sheet.charmLasting}%`,
    `- 친구·지인이 연인이 되는 신호: ${sheet.friendToLover ? "있음" : "뚜렷하지 않음"}`,
  ].join("\n");
};

/** 4장 사용설명서: 애인(연인·배우자)에게 보내는 카드 */
export const formatManualKo = (sheet: LoveFactSheet): string =>
  [
    "## 사용설명서 재료",
    ...(sheet.innerNeed ? [`- 속으로 바라는 것: ${sheet.innerNeed}`] : []),
    `- 마음 표현: ${sheet.expression.text}`,
    `- 다가가는 속도: ${sheet.speed.text}`,
    ...(sheet.selfCues
      ? [`- 답장 기다릴 때 모습: ${sheet.selfCues.some.waiting}`]
      : []),
    ...(sheet.conflict.trigger
      ? [`- 틀어지는 순간: ${sheet.conflict.trigger}`]
      : []),
    `- 싸울 때 꺼내는 카드: ${sheet.conflict.label}`,
    `- 풀리는 방법 재료: ${sheet.conflict.antidote}`,
  ].join("\n");

/**
 * 처방 재료. 행동 뜻까지 엔진이 정한다. 2회차에서 "상대에게 바라는 것"을 넘겼더니
 * 모델이 손님 본인의 행동("판단 미루기")으로 바꿔 썼다.
 */
export const formatPrescriptionKo = (
  sheet: LoveFactSheet,
  guest: LoveGuest
): string => {
  const together = isTogether(guest);
  const { habit, place, need } = sheet.prescription;
  return [
    "## 처방 재료 (세 행동에 하나씩, 행동의 뜻은 그대로 살려요)",
    `- 첫째 행동: ${habit}`,
    together
      ? `- 둘째 행동: ${place}에서 둘이 처음 해 보는 일 하나 하기`
      : `- 둘째 행동: 이번 주에 ${place}에 한 번 가 보기`,
    ...(need
      ? [
          together
            ? `- 셋째 행동: 상대에게 '${need}'이 필요하다고 말로 부탁하기 (내가 바라는 걸 상대에게 말하는 행동이에요)`
            : `- 셋째 행동: 다음에 누군가를 만나면 '${need}'을 주는 사람인지 처음 몇 번 만날 때 눈여겨보기 (내가 바라는 걸 상대에게서 찾는 행동이에요)`,
        ]
      : []),
  ].join("\n");
};
