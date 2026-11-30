import type { LoveFactSheet } from "@/libs/zi-wei-dou-shu/calculators/love-fortune-facts";
import {
  LOVE_TYPE_MATCH,
  LOVE_TYPES,
} from "@/libs/zi-wei-dou-shu/constants/lifetime-facts/love-deep-facts";
import type { LoveType } from "@/libs/zi-wei-dou-shu/constants/lifetime-facts/love-deep-facts";
import type { MainStarName } from "@/libs/zi-wei-dou-shu/constants/stars";

export interface LoveTypeMatchCard {
  type: LoveType;
  why: string;
}

/**
 * 연애 유형 카드에 그리는 값. 예고편·본편·공유 페이지가 같은 카드를 쓴다.
 * 카드는 무료 영역이라, 본편 섹션 본문은 넣지 않고 엔진이 정한 짧은 값만 담는다.
 */
export interface LoveCardData {
  type: LoveType;
  /** "이거 완전 나잖아" 목록 (엔진 장면 단서 그대로) */
  checklist: string[];
  /** 잘 맞는 유형 */
  good?: LoveTypeMatchCard;
  /** 잘 안 맞는 유형 */
  bad?: LoveTypeMatchCard;
}

/** 유형 번호로 주성을 찾는다. 저장된 옛 결과에는 주성 이름이 없어서 번호로 되짚는다. */
const starOfType = (type: LoveType): MainStarName | undefined =>
  (Object.entries(LOVE_TYPES) as [MainStarName, LoveType][]).find(
    ([, t]) => t.no === type.no
  )?.[0];

export const toLoveCard = (sheet: LoveFactSheet): LoveCardData => {
  const cues = sheet.selfCues;
  const checklist = cues
    ? [cues.preview.good, cues.some.waiting, cues.preview.bad]
    : [];
  const star = starOfType(sheet.type);
  const match = star ? LOVE_TYPE_MATCH[star] : undefined;
  return {
    type: sheet.type,
    checklist,
    ...(match
      ? {
          good: { type: LOVE_TYPES[match.good], why: match.goodWhy },
          bad: { type: LOVE_TYPES[match.bad], why: match.badWhy },
        }
      : {}),
  };
};
