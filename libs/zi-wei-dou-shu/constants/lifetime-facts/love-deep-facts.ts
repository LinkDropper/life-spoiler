import type { MainStarName } from "../stars";

/**
 * 연애 운세(딥다이브) 전용 재료표 (LLM 전용, KO). 설계: specs/love-fortune.md
 *
 * ⚠️ 초안. ziwei-expert 검증 전이다. 가중치는 아래 근거를 숫자로 옮긴 첫 안이고,
 * 실제 명반 표본에서 분포를 보고 조정한다.
 *
 * 근거 요약 (부록 B)
 * - 진도를 미는 쪽: 도화 주성(탐랑·염정), 칠살(번개 결혼), 파군(조혼 흉 = 빨리 붙고 빨리 흔들림),
 *   편도화(천요·함지). 늦추는 쪽: 만혼을 처방받는 주성이 많음(자미·천동·천량·천상 등),
 *   부처궁 화기(속앓이), 명궁 화기 → 부처궁(만혼 경향).
 * - 표현: 태양(직선적), 거문(말다툼), 화권(주도), 화과(드러남) ↔ 태음·무곡(속에 담음), 화기(속앓이).
 * - 갈등 카드: Gottman 네 기수 중 비난·방어·담쌓기만 쓴다(경멸은 손님을 깎아내리는 말이라 쓰지 않음).
 */

/** 연애 캐릭터 라벨. 명궁 주성 기준 은유 키워드 (케이테스트 라벨스티커 방식) */
export const LOVE_LABELS: Record<MainStarName, string> = {
  자미: "다 정리해 주고 사과는 기다리는 사람",
  천기: "답장 한 줄을 세 번 다시 읽는 사람",
  태양: "좋아하면 온 동네가 먼저 아는 사람",
  무곡: "말 대신 계좌이체로 마음을 보여 주는 사람",
  천동: "같이 누워 있는 게 최고의 데이트인 사람",
  염정: "좋아하는 마음이 얼굴에 다 쓰여 있는 사람",
  천부: "천천히 데워지고 오래 식지 않는 사람",
  태음: "속으로 열 번 좋아하고 겉으로 한 번 말하는 사람",
  탐랑: "설렘을 귀신같이 알아채는 사람",
  거문: "싸우고 나서 말로 끝장을 보는 사람",
  천상: "상대 기분부터 맞춰 주다 내 마음을 놓치는 사람",
  천량: "연애도 챙겨 주는 쪽이 편한 사람",
  칠살: "마음먹으면 한 번에 직진하는 사람",
  파군: "시작은 불꽃, 그다음은 매번 새로 쓰는 사람",
};

export interface LoveType {
  /** 도감 번호 (1~14) */
  no: number;
  /** 화면·공유 카드에 크게 나가는 유형명 */
  name: string;
  /** 유형명 아래 한 줄 */
  line: string;
  /** '#' 없이 적는다 */
  tags: [string, string];
  /** public/images/love/types/{image}.png */
  image: string;
}

/**
 * 연애 유형 14종 (명궁 주성 기준). 공유 카드·도감용 짧은 이름이다.
 * LOVE_LABELS는 LLM이 본문에 쓰는 설명형 이름이라 따로 둔다.
 */
export const LOVE_TYPES: Record<MainStarName, LoveType> = {
  자미: {
    no: 1,
    name: "자존심 만렙",
    line: "져 주는 건 내 사전에 없음",
    tags: ["먼저연락안함", "사과는네가"],
    image: "jami",
  },
  천기: {
    no: 2,
    name: "답장 분석러",
    line: "읽씹 1분에 시나리오 10개 씀",
    tags: ["ㅇㅇ의뜻해석중", "보내기전3번수정"],
    image: "cheongi",
  },
  태양: {
    no: 3,
    name: "비밀연애 불가",
    line: "좋아하면 온 세상이 다 앎",
    tags: ["프사부터바뀜", "친구들이먼저앎"],
    image: "taeyang",
  },
  무곡: {
    no: 4,
    name: "사랑은 결제로",
    line: "말로는 못 해도 카드는 긁음",
    tags: ["표현대신선물", "밥값은내가"],
    image: "mugok",
  },
  천동: {
    no: 5,
    name: "침대 데이트파",
    line: '"나가자"는 말이 제일 무서움',
    tags: ["집데이트최고", "약속취소환영"],
    image: "cheondong",
  },
  염정: {
    no: 6,
    name: "질투 폭발형",
    line: "좋아하면 올인, 질투도 풀파워",
    tags: ["답장늦으면불안", "애매한건못참음"],
    image: "yeomjeong",
  },
  천부: {
    no: 7,
    name: "뚝배기 연애",
    line: "늦게 끓는데 한번 끓으면 안 식음",
    tags: ["썸만석달", "한번빠지면끝까지"],
    image: "cheonbu",
  },
  태음: {
    no: 8,
    name: "혼자 사랑꾼",
    line: "속으로 고백 열 번, 실제론 0번",
    tags: ["혼자설레고혼자끝냄", "일기장에만솔직"],
    image: "taeeum",
  },
  탐랑: {
    no: 9,
    name: "썸 장인",
    line: "썸은 많은데 연애는 왜 안 되지",
    tags: ["썸만N번째", "눈빛으로시작"],
    image: "tamrang",
  },
  거문: {
    no: 10,
    name: "따박따박 토론러",
    line: "싸우면 이길 때까지 안 잠",
    tags: ["일단얘기좀해", "논리로이김"],
    image: "geomun",
  },
  천상: {
    no: 11,
    name: "프로 맞춰주기러",
    line: '"괜찮아" 해 놓고 혼자 서운함',
    tags: ["네가좋으면다좋아", "서운함은적립중"],
    image: "cheonsang",
  },
  천량: {
    no: 12,
    name: "잔소리 보호자",
    line: "연애하면 보호자 모드 켜짐",
    tags: ["밥은먹었어", "걱정이취미"],
    image: "cheonryang",
  },
  칠살: {
    no: 13,
    name: "직진 불도저",
    line: "좋으면 그날 바로 고백함",
    tags: ["썸은사치", "고민은3초"],
    image: "chilsal",
  },
  파군: {
    no: 14,
    name: "금사빠 금사식",
    line: "빠지는 것도 식는 것도 광속",
    tags: ["시작은불꽃", "같은연애없음"],
    image: "pagun",
  },
};

export interface LoveTypeMatch {
  good: MainStarName;
  goodWhy: string;
  bad: MainStarName;
  badWhy: string;
}

/**
 * 공유 카드의 잘 맞는 유형·안 맞는 유형 (ziwei-expert 초안, 2026-11-30).
 * - good은 7쌍 완전 대칭. 근거: 동궁·짝별(자미탐랑, 일월, 동량, 무파 등), 오행 상생,
 *   다가가는 속도·마음 표현의 보완.
 * - bad는 비대칭. 근거: 오행 상극, 갈등 카드 조합(비난-방어, 비난-담쌓기 악순환), 속도 정면충돌.
 * - 이유 문장은 관계의 엇갈림으로만 쓴다(상대 유형을 깎아내리지 않음).
 * - 천동-천량은 오행상 토극수지만 동량 짝 전통과 역할 보완을 우선했다.
 */
export const LOVE_TYPE_MATCH: Record<MainStarName, LoveTypeMatch> = {
  자미: {
    good: "탐랑",
    goodWhy: "먼저 다가와 주는 상대 덕에 내 자존심이 덜 다쳐요",
    bad: "파군",
    badWhy: "서로 양보 없이 주도권을 쥐려다 자꾸 엇갈려요",
  },
  천기: {
    good: "염정",
    goodWhy: "마음이 얼굴에 다 보이는 상대라 내 추측이 줄어요",
    bad: "무곡",
    badWhy: "둘 다 속마음을 아끼다 서로 마음을 놓치기 쉬워요",
  },
  태양: {
    good: "태음",
    goodWhy: "내가 드러내는 만큼 상대가 속으로 깊이 받아 줘요",
    bad: "칠살",
    badWhy: "둘 다 빠르게 밀고 가다 정면으로 부딪히기 쉬워요",
  },
  무곡: {
    good: "파군",
    goodWhy: "말수 적은 나를 상대가 새로운 재미로 이끌어 줘요",
    bad: "염정",
    badWhy: "표현을 바라는 쪽과 행동으로 보이는 쪽이 엇갈려요",
  },
  천동: {
    good: "천량",
    goodWhy: "느긋한 나를 상대가 알뜰하게 챙겨 줘서 편안해요",
    bad: "거문",
    badWhy: "한쪽은 따지고 다른 쪽은 피해서 대화가 자꾸 겉돌아요",
  },
  염정: {
    good: "천기",
    goodWhy: "내 감정이 클 때 상대가 차분히 생각하며 받아 줘요",
    bad: "태양",
    badWhy: "서로 마음을 크게 드러내다 불안이 커지기 쉬워요",
  },
  천부: {
    good: "칠살",
    goodWhy: "천천히 데워지는 나를 상대가 먼저 확 끌어 줘요",
    bad: "탐랑",
    badWhy: "안정을 바라는 쪽과 설렘을 바라는 쪽이 엇갈려요",
  },
  태음: {
    good: "태양",
    goodWhy: "말 못 하는 내 마음을 상대가 환하게 열어 줘요",
    bad: "탐랑",
    badWhy: "속으로 깊이 품는 쪽과 가볍게 다가가는 쪽이 엇갈려요",
  },
  탐랑: {
    good: "자미",
    goodWhy: "설렘만 좇는 나를 상대가 든든하게 붙잡아 줘요",
    bad: "천량",
    badWhy: "자유롭고 싶은 마음과 챙기려는 마음이 엇갈려요",
  },
  거문: {
    good: "천상",
    goodWhy: "따지는 나를 상대가 부드럽게 맞춰 주며 들어 줘요",
    bad: "자미",
    badWhy: "서로 먼저 물러서지 않아 말다툼이 길어지기 쉬워요",
  },
  천상: {
    good: "거문",
    goodWhy: "맞추느라 삼킨 내 말을 상대가 대신 꺼내 줘요",
    bad: "천동",
    badWhy: "서로 맞추다 결정은 아무도 못 해 관계가 겉돌아요",
  },
  천량: {
    good: "천동",
    goodWhy: "챙겨 주는 나를 상대가 편안하게 받아 줘서 좋아요",
    bad: "파군",
    badWhy: "챙기려는 마음과 바뀌고 싶은 마음이 서로 엇갈려요",
  },
  칠살: {
    good: "천부",
    goodWhy: "빠른 직진을 상대가 느긋하게 받아 줘서 균형이 잡혀요",
    bad: "천기",
    badWhy: "바로 움직이는 속도와 따져 보는 속도가 엇갈려요",
  },
  파군: {
    good: "무곡",
    goodWhy: "자꾸 바뀌는 내 기분을 상대가 묵직하게 잡아 줘요",
    bad: "천부",
    badWhy: "굳히려는 쪽과 새로 해 보려는 쪽이 자꾸 엇갈려요",
  },
};

/** 다가가는 속도 (+ 빨리 빠짐 / - 천천히 데워짐) */
export const SPEED_WEIGHT: Record<MainStarName, number> = {
  자미: -6,
  천기: -2,
  태양: 8,
  무곡: -4,
  천동: -6,
  염정: 10,
  천부: -10,
  태음: -8,
  탐랑: 14,
  거문: -2,
  천상: -6,
  천량: -10,
  칠살: 14,
  파군: 10,
};

/** 마음 표현 (+ 드러내는 편 / - 속에 담는 편) */
export const EXPRESSION_WEIGHT: Record<MainStarName, number> = {
  자미: -4,
  천기: 2,
  태양: 14,
  무곡: -12,
  천동: 4,
  염정: 8,
  천부: -6,
  태음: -12,
  탐랑: 10,
  거문: 8,
  천상: -4,
  천량: -2,
  칠살: 2,
  파군: 6,
};

/** 스킨십 진도 (+ 직진 / - 느긋) */
export const SKINSHIP_WEIGHT: Record<MainStarName, number> = {
  자미: -6,
  천기: -4,
  태양: 6,
  무곡: -6,
  천동: 6,
  염정: 12,
  천부: -8,
  태음: -2,
  탐랑: 16,
  거문: -2,
  천상: -4,
  천량: -10,
  칠살: 8,
  파군: 10,
};

/** 쉬운 말 근거 (별 이름 없이). 좌표·게이지 옆 "왜 그런지" 한 줄 재료 */
export const STAR_LOVE_REASON: Record<MainStarName, string> = {
  자미: "자존심이 세서 먼저 숙이기 어려운 쪽이에요",
  천기: "머리로 한 번 더 따져 보고 움직이는 쪽이에요",
  태양: "좋으면 숨기지 못하고 먼저 다가가는 쪽이에요",
  무곡: "마음을 말보다 행동과 책임으로 보여 주는 쪽이에요",
  천동: "편하고 다정한 시간을 좋아하는 쪽이에요",
  염정: "감정이 크고 얼굴에 바로 드러나는 쪽이에요",
  천부: "안전하다고 느껴야 마음을 여는 쪽이에요",
  태음: "섬세하고 속으로 오래 품는 쪽이에요",
  탐랑: "설렘에 반응이 빠르고 매력을 잘 쓰는 쪽이에요",
  거문: "말로 확인하고 따져야 마음이 놓이는 쪽이에요",
  천상: "상대에게 맞춰 주며 관계를 지키는 쪽이에요",
  천량: "챙겨 주고 지켜 주는 데서 마음이 생기는 쪽이에요",
  칠살: "결심이 서면 망설이지 않는 쪽이에요",
  파군: "새로운 자극에 끌리고 판을 바꾸는 쪽이에요",
};

/** 갈등 카드 (Gottman 네 기수 중 셋) */
export type ConflictCard = "비난" | "방어" | "담쌓기";

export const CONFLICT_CARD_LABEL: Record<ConflictCard, string> = {
  비난: "날 선 말이 먼저 나가는 카드",
  방어: "'나는 잘못 없어'를 먼저 꺼내는 카드",
  담쌓기: "입을 닫고 연락을 끊는 카드",
};

/** 해독제 재료 (Gottman 회복 시도). 장면 단서만 두고 문장은 LLM이 쓴다 */
export const CONFLICT_ANTIDOTE: Record<ConflictCard, string> = {
  비난: "상대를 탓하는 말 대신 '나는 이게 서운했어'로 시작하기",
  방어: "변명 전에 상대 말 중 맞는 부분 하나 인정하기",
  담쌓기: "'20분만 쉬고 다시 얘기하자'고 돌아올 시간을 말하고 쉬기",
};

/** 주성 → 기본 갈등 카드 (살성이 없을 때) */
export const STAR_CONFLICT_CARD: Record<MainStarName, ConflictCard> = {
  자미: "방어",
  천기: "담쌓기",
  태양: "비난",
  무곡: "담쌓기",
  천동: "담쌓기",
  염정: "비난",
  천부: "방어",
  태음: "담쌓기",
  탐랑: "방어",
  거문: "비난",
  천상: "방어",
  천량: "방어",
  칠살: "비난",
  파군: "비난",
};

/** 살성 → 갈등 카드와 쉬운 말 근거. 부처궁에 있을 때 주성보다 먼저 본다 */
export const SHA_CONFLICT: Record<
  string,
  { card: ConflictCard; reason: string }
> = {
  양인: { card: "비난", reason: "다툴 때 말이 날카로워지기 쉬운 자리예요" },
  화성: { card: "비난", reason: "화가 확 올라왔다가 빨리 식는 자리예요" },
  타라: { card: "담쌓기", reason: "서운함을 속으로 오래 끌고 가는 자리예요" },
  영성: { card: "담쌓기", reason: "겉은 조용한데 속은 오래 끓는 자리예요" },
  지공: {
    card: "담쌓기",
    reason: "마음이 갑자기 식은 것처럼 거리를 두는 자리예요",
  },
  지겁: {
    card: "방어",
    reason: "손해 보는 느낌이 들면 마음을 거둬들이는 자리예요",
  },
};

/** 도화성 정/편 구분과 쉬운 말 뜻 */
export type PeachKind = "lasting" | "short";

export const PEACH_STARS: Record<string, { kind: PeachKind; reading: string }> =
  {
    홍란: {
      kind: "lasting",
      reading: "만날수록 진지해져 앞날 얘기까지 하게 되는 사이",
    },
    천희: {
      kind: "lasting",
      reading: "같이 웃을 일이 많아 편하게 가까워지는 사이",
    },
    천요: {
      kind: "short",
      reading: "말보다 눈빛과 분위기에 먼저 끌려 시작하는 사이",
    },
    함지: {
      kind: "short",
      reading: "그날 기분에 이끌려 하루 만에 가까워지는 사이",
    },
  };

/**
 * 도화성이 앉은 자리의 쉬운 말. 손님이 실제로 가는 곳을 예로 든다.
 * 1회차 "혼자 있을 때 떠올리는 마음", 2회차 "같이 먹고 놀고 돈 쓰는 자리"는
 * 궁 뜻을 줄인 말이라 읽어도 어디인지 안 잡혔고, 모델이 "돈 쓰는 방식"으로 잘못 읽었다.
 * 12궁 모두 둔다. ⚠️ 궁 뜻을 장소로 옮긴 초안.
 */
export const PEACH_PLACE: Record<string, string> = {
  명궁: "처음 만난 자리 (첫인상만으로 상대가 먼저 관심을 보임)",
  형제궁: "친한 친구나 형제가 소개해 주는 자리",
  부처궁: "단둘이 만나는 자리 (둘만 있을 때 가까워짐)",
  자녀궁: "취미 모임 (보드게임, 공연, 원데이 클래스 같은 곳)",
  재백궁: "맛집이나 술자리 같은 먹고 노는 모임",
  질액궁: "운동하는 곳 (헬스장, 러닝 크루, 운동 동호회)",
  천이궁: "여행지나 처음 가 보는 동네",
  교우궁: "친구 모임이나 여럿이 어울리는 자리",
  관록궁: "매일 오가는 곳에서 자주 마주치는 사이",
  전택궁: "집 근처 단골 카페나 동네 가게",
  복덕궁: "혼자 즐기는 취미를 하러 간 곳 (전시, 서점, 영화관)",
  부모궁: "선배나 윗사람이 이어 주는 자리",
};

/** 연애 좌표 칸 이름 (속도 50 이상 = 빨리, 표현 50 이상 = 드러냄) */
export const LOVE_QUADRANT = {
  fastShow: "먼저 다가가 티 내는 쪽",
  fastHold: "말없이 먼저 움직이는 쪽",
  slowShow: "천천히 다가가 솔직하게 말하는 쪽",
  slowHold: "천천히 데워지고 속에 담는 쪽",
} as const;

/** 처방 1: 좌표 칸별로 고칠 습관 하나 */
export const QUADRANT_HABIT: Record<keyof typeof LOVE_QUADRANT, string> = {
  fastShow: "답을 기다리는 동안 확인 메시지를 한 번 덜 보내기",
  fastHold: "챙겨 준 행동 뒤에 마음을 말 한마디로 붙이기",
  slowShow: "생각만 하지 말고 먼저 약속 날짜를 잡기",
  slowHold: "이번 주에 내가 먼저 연락 한 번 하기",
};

/**
 * 썸 마무리 한 줄: 세 번째 만남에서 평소와 반대로 해 볼 방향 (속도 50 이상 = fast).
 * 6회차에서 "다르게 해 볼 행동"만 지시했더니 모델이 세 번째 만남 장면의 행동을 그대로 다시 말했다.
 * 처방 첫째 행동(QUADRANT_HABIT)과 겹치지 않게 둔다.
 */
export const SOME_TURN = {
  fast: "다음 약속의 날짜나 장소를 내가 정하지 말고 상대가 고를 틈을 남기기",
  slow: "헤어지기 전에 오늘 좋았던 점 하나를 그 자리에서 말로 꺼내기",
} as const;

/**
 * 연애 유형 희소성: 명궁 주성 빈도(%). 1975~2010년생 모든 날짜 × 12시진 157,788개 명반 실측
 * (scripts/fortune-quality/love-type-rarity.ts, 2026-11-30).
 * 4%대 8종은 서로 0.2%p 안이라 "몇 번째로 흔한"은 쓰지 않고 비율만 보여 준다.
 */
export const LOVE_TYPE_RARITY: Record<MainStarName, number> = {
  천기: 12.6,
  태양: 12.4,
  천동: 12.3,
  자미: 9.8,
  무곡: 9.7,
  염정: 9.7,
  천량: 4.3,
  거문: 4.2,
  칠살: 4.2,
  파군: 4.2,
  탐랑: 4.2,
  천부: 4.2,
  천상: 4.1,
  태음: 4.1,
};

export interface PartnerLook {
  /** 화면에 나가는 인상 키워드 3개 (얼굴형·눈매·표정·분위기만, 체형·피부색 없음) */
  keywords: [string, string, string];
  /** 이미지 프롬프트용 영어 키워드 */
  prompt: string;
  /** 원전 근거 한 줄 (화면 "이 얼굴의 근거"). 원전에 형모가 없는 별은 통설로 적는다 */
  basis: string;
}

/**
 * 운명의 상대 인상. 부처궁 주성(비면 대궁 차성) 기준. specs/love-fortune-v2.md 1-1 표.
 * 원전의 별별 형모는 명궁(본인) 기준이고 부처궁(상대)으로 옮기는 건 후대 통설이다.
 * 원전 "肥滿"은 체형이 아니라 "부드러운 윤곽"으로 옮겼다.
 */
export const PARTNER_LOOK: Record<MainStarName, PartnerLook> = {
  자미: {
    keywords: ["반듯한 자세", "차분한 눈빛", "단정한 차림"],
    prompt:
      "calm composed expression, upright posture, steady gaze, classic tidy style",
    basis: "연인 자리의 별이 듬직하고 점잖은 인상의 별이에요",
  },
  천기: {
    keywords: ["또렷한 눈매", "표정이 풍부한 얼굴", "가벼운 캐주얼"],
    prompt: "quick bright eyes, expressive lively face, casual layered style",
    basis: "연인 자리의 별이 눈빛이 빠르고 표정이 많은 인상의 별이에요",
  },
  태양: {
    keywords: ["환한 얼굴", "시원한 웃음", "밝은 분위기"],
    prompt: "open bright face, broad warm smile, radiant cheerful mood",
    basis: "연인 자리의 별이 얼굴이 환하고 당당한 인상의 별이에요",
  },
  무곡: {
    keywords: ["선이 또렷한 얼굴", "곧은 눈빛", "깔끔한 차림"],
    prompt:
      "clean defined facial lines, steady direct gaze, neat practical style",
    basis: "연인 자리의 별이 단단하고 꾸밈없는 분위기의 별이에요",
  },
  천동: {
    keywords: ["부드러운 얼굴선", "순한 눈매", "편안한 미소"],
    prompt: "soft rounded facial features, gentle eyes, relaxed easy smile",
    basis: "연인 자리의 별이 온화하고 맑은 인상의 별이에요",
  },
  염정: {
    keywords: ["눈빛이 강한 얼굴", "짙은 눈썹", "존재감 있는 분위기"],
    prompt: "striking eyes, defined brows, charismatic presence",
    basis: "연인 자리의 별이 눈빛이 빛나고 눈썹이 또렷한 인상의 별이에요",
  },
  천부: {
    keywords: ["균형 잡힌 얼굴", "생기 있는 표정", "단정한 분위기"],
    prompt:
      "balanced face, fresh lively expression, kind composed look, well-groomed",
    basis: "연인 자리의 별이 얼굴이 반듯하고 단정한 인상의 별이에요",
  },
  태음: {
    keywords: ["섬세한 이목구비", "차분한 눈빛", "조용한 분위기"],
    prompt: "refined delicate features, calm soft gaze, quiet elegance",
    basis: "연인 자리의 별이 곱고 온화한 인상의 별이에요",
  },
  탐랑: {
    keywords: ["눈길을 끄는 눈매", "장난기 있는 표정", "감각 있는 차림"],
    prompt: "captivating eyes, playful expression, stylish sociable charm",
    basis: "연인 자리의 별이 눈길을 끌고 사람을 좋아하는 별이에요",
  },
  거문: {
    keywords: ["생각이 깊어 보이는 눈", "또렷한 입매", "지적인 분위기"],
    prompt: "thoughtful intense eyes, articulate mouth, intelligent look",
    basis: "연인 자리의 별이 말이 또렷하고 생각이 깊은 인상의 별이에요",
  },
  천상: {
    keywords: ["단정한 얼굴", "믿음직한 눈빛", "깔끔한 차림"],
    prompt: "tidy trustworthy face, gentle dependable gaze, neat clean style",
    basis: "연인 자리의 별이 점잖고 믿음직한 인상의 별이에요",
  },
  천량: {
    keywords: ["차분한 얼굴", "어른스러운 눈빛", "수수한 차림"],
    prompt: "mature calm face, caring steady gaze, understated simple style",
    basis: "연인 자리의 별이 어른스럽고 챙겨 주는 분위기의 별이에요",
  },
  칠살: {
    keywords: ["큰 눈", "결단력 있는 표정", "선이 굵은 분위기"],
    prompt: "large striking eyes, decisive expression, strong bold presence",
    basis: "연인 자리의 별이 눈이 크고 기세가 있는 인상의 별이에요",
  },
  파군: {
    keywords: ["짙은 눈썹", "개성 있는 차림", "자유로운 분위기"],
    prompt: "bold broad brows, edgy individual style, free-spirited mood",
    basis: "연인 자리의 별이 눈썹이 넓고 개성이 강한 인상의 별이에요",
  },
};

/** 부처궁 생년 사화에 따른 인상 보정 (spec 1-1) */
export const PARTNER_LOOK_SIHUA: Record<
  string,
  { keyword: string; prompt: string }
> = {
  화록: { keyword: "다가가기 편한 인상", prompt: "approachable warm vibe" },
  화권: { keyword: "자신감 있는 자세", prompt: "confident posture" },
  화과: { keyword: "정돈된 인상", prompt: "polished put-together look" },
  화기: {
    keyword: "말수 적은 신중한 인상",
    prompt: "reserved thoughtful demeanor",
  },
};

/** 부처궁에 홍란·천희가 있으면 (道藏本 "惟有紅鸞貌最奇") */
export const PARTNER_LOOK_PEACH = {
  keyword: "밝고 호감 가는 인상",
  prompt: "bright likable charm",
} as const;

/** 인연 지도 장소 유형 (libs/fortune/love-places.ts의 키와 같다) */
export type LovePlaceType =
  | "food"
  | "exercise"
  | "culture"
  | "hobby"
  | "travel"
  | "cafe"
  | "crowd"
  | "walk";

/**
 * 도화성이 앉은 자리 → 지도에 찍을 장소 유형. PEACH_PLACE의 쉬운 말을 실제 장소로 옮긴다.
 * 사람·관계를 뜻하는 자리(소개, 윗사람)는 그 만남이 흔히 일어나는 장소로 옮겼다.
 */
export const PEACH_PLACE_TYPE: Record<string, LovePlaceType> = {
  명궁: "crowd",
  형제궁: "food",
  부처궁: "walk",
  자녀궁: "hobby",
  재백궁: "food",
  질액궁: "exercise",
  천이궁: "travel",
  교우궁: "crowd",
  관록궁: "cafe",
  전택궁: "cafe",
  복덕궁: "culture",
  부모궁: "culture",
};
