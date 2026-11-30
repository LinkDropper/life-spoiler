import type {
  LifetimeFortuneData,
  LoveFortuneData,
  PastLifeFortuneData,
  YearlyFortuneData,
} from "@/libs/supabase/fortune";

import { buildLockedQuestions } from "./lifetime-extras";
import { toLoveCard } from "./love-card";
import type { LoveCardData } from "./love-card";
import type { LockedQuestion } from "./lifetime-extras";

/**
 * 결제 전(예고편) 응답에 실을 데이터.
 * 예고편 화면이 실제로 그리는 필드만 남기고, 유료 본편 내용은 서버에서 잘라낸다.
 * 화면에서만 가리면 개발자 도구로 본편 전체가 보이기 때문이다.
 */

export interface LifetimePreviewPayload {
  language?: LifetimeFortuneData["language"];
  chart: LifetimeFortuneData["chart"];
  rawChart: LifetimeFortuneData["rawChart"];
  interpretation: {
    lifeSpoiler: LifetimeFortuneData["interpretation"]["lifeSpoiler"];
    /** 본편에 답이 있는 질문 라벨. 연도·내용 없이 종류와 개수만 */
    lockedQuestions: LockedQuestion[];
  };
}

export const toLifetimePreview = (
  data: LifetimeFortuneData
): LifetimePreviewPayload => ({
  language: data.language,
  chart: data.chart,
  rawChart: data.rawChart,
  interpretation: {
    lifeSpoiler: data.interpretation.lifeSpoiler,
    lockedQuestions: buildLockedQuestions(data.interpretation),
  },
});

export interface YearlyPreviewPayload {
  language?: YearlyFortuneData["language"];
  year: number;
  chart: YearlyFortuneData["chart"];
  rawChart: YearlyFortuneData["rawChart"];
  yearlySihua: YearlyFortuneData["yearlySihua"];
  interpretation: {
    overview: YearlyFortuneData["interpretation"]["overview"];
  };
}

export const toYearlyPreview = (
  data: YearlyFortuneData
): YearlyPreviewPayload => ({
  language: data.language,
  year: data.year,
  chart: data.chart,
  rawChart: data.rawChart,
  yearlySihua: data.yearlySihua,
  interpretation: { overview: data.interpretation.overview },
});

type PastLifeInterpretation = PastLifeFortuneData["interpretation"];

export interface PastLifePreviewPayload {
  language?: PastLifeFortuneData["language"];
  chart: PastLifeFortuneData["chart"];
  rawChart: PastLifeFortuneData["rawChart"];
  interpretation: Pick<
    PastLifeInterpretation,
    "spoiler" | "world" | "imageUrl"
  >;
}

export const toPastLifePreview = (
  data: PastLifeFortuneData
): PastLifePreviewPayload => ({
  language: data.language,
  chart: data.chart,
  rawChart: data.rawChart,
  interpretation: {
    spoiler: data.interpretation.spoiler,
    world: data.interpretation.world,
    imageUrl: data.interpretation.imageUrl,
  },
});

export interface LovePreviewPayload {
  version?: 2;
  language?: LoveFortuneData["language"];
  relationshipStatus: LoveFortuneData["relationshipStatus"];
  frame: LoveFortuneData["interpretation"]["frame"];
  chart: LoveFortuneData["chart"];
  rawChart: LoveFortuneData["rawChart"];
  card: LoveCardData;
  /** 명궁 주성 빈도(%) */
  rarity: number;
  /** 10년 시즌 수 (어느 해인지는 본편) */
  seasonCount: number;
  /** 솔로: 운명의 상대 첫인상 한 줄 */
  firstImpression?: string;
  /** 솔로: 흐린 상대 사진이 있는지 (사진 자체는 흐림 처리 라우트로만 내려간다) */
  hasPartnerImage: boolean;
  /** 연애 중·기혼: 오래 편한 연인 체크리스트 첫 칸 */
  firstCheck?: string;
}

/** 연애 운세 예고편: 엔진 값만 남긴다. 본편 섹션·재료표·사진 URL·시즌 연도는 뺀다 */
export const toLovePreview = (data: LoveFortuneData): LovePreviewPayload => {
  const { sheet, frame } = data.interpretation;
  return {
    version: data.version,
    language: data.language,
    relationshipStatus: data.relationshipStatus,
    frame,
    chart: data.chart,
    rawChart: data.rawChart,
    card: toLoveCard(sheet),
    rarity: sheet.rarity,
    seasonCount: sheet.timeline.years.filter((y) => y.kind === "season").length,
    hasPartnerImage: !!data.partnerImageUrl,
    ...(frame === "solo"
      ? sheet.attract
        ? { firstImpression: sheet.attract.title }
        : {}
      : { firstCheck: sheet.lasting?.title ?? sheet.attract?.title }),
  };
};
