import type {
  ChartFact,
  ChartFactGroup,
} from "@/libs/zi-wei-dou-shu/calculators/love-chart-facts";
import type { LoveFactSheet } from "@/libs/zi-wei-dou-shu/calculators/love-fortune-facts";
import type { LoveSeasonV3Timeline } from "@/libs/zi-wei-dou-shu/calculators/love-seasons-v3";

import type { LoveGuest } from "./love-fact-format";

// ============================================================
// 연애 운세 KO 데이터 블록 (실험: 명반 사실 해석 방식).
// 섹션마다 관련 자리의 사실만 넘긴다(모든 섹션에 같은 블록을 주면 같은 장면이 되풀이됨).
// ============================================================

export const formatChartFactsKo = (
  facts: ChartFact[],
  groups: readonly ChartFactGroup[]
): string =>
  [
    "## 명반 사실 (번호 / [자리] 별(별명, 자리의 밝기) / 성질 / 그림자)",
    ...facts
      .filter((f) => groups.includes(f.group))
      .map((f) => `- ${f.id} ${f.text}`),
  ].join("\n");

const LEVEL_KO = { strong: "강함", normal: "보통", weak: "약함" } as const;

const KIND_KO = {
  serious: "정식 인연의 해",
  spark: "짧은 설렘의 해",
  rest: "걸림의 해",
  none: "",
} as const;

export const formatTimelineV3Ko = (
  timeline: LoveSeasonV3Timeline,
  guest: LoveGuest
): string => {
  const together =
    guest.relationshipStatus === "dating" ||
    guest.relationshipStatus === "married";
  return [
    "## 대운(10년 운)의 연애 기상 (엔진 계산)",
    ...timeline.climates.map(
      (c) =>
        `- ${c.startYear}~${c.endYear}년: ${LEVEL_KO[c.level]} / ${c.basis.map((b) => b.plain).join(" / ") || "연애 쪽에 두드러진 기운이 없어요"}`
    ),
    "",
    together
      ? "## 앞으로 10년 관계 시즌 (연도와 별 개수는 그대로 써요)"
      : "## 앞으로 10년 인연 시즌 (연도와 별 개수는 그대로 써요)",
    ...timeline.years
      .filter((y) => y.kind !== "none")
      .map((y) =>
        y.kind === "rest"
          ? `- ${y.year}년 걸림의 해 (rests에 넣어요): ${y.basis.find((b) => b.point === 0)?.plain ?? ""}`
          : `- ${y.year}년 ${"★".repeat(y.stars)} ${KIND_KO[y.kind]} (seasons에 넣어요): ${y.basis
              .filter(
                (b) => b.point > 0 && !b.text.startsWith("대운 연애 기상")
              )
              .map((b) => b.plain)
              .join(" / ")}`
      ),
    ...(timeline.years.some((y) => y.kind !== "none")
      ? []
      : ["- 10년 안에 두드러진 시즌 없음"]),
  ].join("\n");
};

/** 처방용: 지금 10년 기상 + 올해·내년 */
export const formatNowTimingKo = (timeline: LoveSeasonV3Timeline): string => {
  const [thisYear, nextYear] = timeline.years;
  const [climate] = timeline.climates;
  const line = (y: (typeof timeline.years)[number] | undefined) =>
    y
      ? `- ${y.year}년: ${y.kind === "none" ? "두드러진 시즌은 아님" : KIND_KO[y.kind]} / ${
          y.basis
            .filter(
              (b) => b.point !== 0 && !b.text.startsWith("대운 연애 기상")
            )
            .map((b) => b.plain)
            .join(" / ") || "특별한 기운 없음"
        }`
      : "";
  return [
    "## 지금 시기 재료 (엔진 계산)",
    climate
      ? `- 지금 10년(${climate.startYear}~${climate.endYear}년) 연애 기상 ${LEVEL_KO[climate.level]}: ${climate.basis.map((b) => b.plain).join(" / ") || "두드러진 기운 없음"}`
      : "",
    line(thisYear),
    line(nextYear),
  ]
    .filter(Boolean)
    .join("\n");
};

const axisLine = (name: string, axis: LoveFactSheet["speed"]): string =>
  `- ${name}: ${axis.score}/100, ${axis.text}이에요`;

export const formatSkinshipAxesKo = (sheet: LoveFactSheet): string =>
  [
    "## 진도 재료 (엔진 계산)",
    axisLine("스킨십 진도 속도", sheet.skinship),
    axisLine("마음 표현", sheet.expression),
    "- 비교 기준: 첫 키스까지 '세 번째 만남 이내'가 가장 많아요(국내 조사 36.6%).",
  ].join("\n");
