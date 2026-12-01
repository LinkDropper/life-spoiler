/**
 * 연애 운세 v2 시기 규칙 분포 측정 (LLM 호출 없음)
 *
 * 실행 (저장소 루트):
 *   pnpm exec ts-node -r tsconfig-paths/register \
 *     -O '{"module":"commonjs","moduleResolution":"node"}' --transpile-only \
 *     scripts/fortune-quality/love-season-distribution.ts [표본 수, 기본 600]
 *
 * 1975~2008년생 임의 날짜·시각·성별 표본으로
 * - 10년 타임라인의 시즌 수, 쉬는 해 수, 시즌 점수 분포 (별점 구간 정하기)
 * - 명궁 주성 빈도는 love-type-rarity.ts에서 따로 센다
 * 를 출력한다. 시드를 고정해 같은 표본이 나온다.
 */

import { calculateDayun } from "@/libs/zi-wei-dou-shu/calculators/dayun";
import {
  buildLoveSeasonTimeline,
  classifyLoveYear,
  lunarNewYearKst,
  scoreLoveYear,
} from "@/libs/zi-wei-dou-shu/calculators/love-seasons";
import { generateZiweiChart } from "@/libs/zi-wei-dou-shu/core";

const SAMPLE = Number(process.argv[2] ?? 600);
const NOW = lunarNewYearKst(2026) + 300 * 24 * 60 * 60 * 1000; // 2026년 12월쯤

let seed = 20261130;
const rand = (): number => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const pick = (min: number, max: number): number =>
  min + Math.floor(rand() * (max - min + 1));
const pad = (n: number): string => String(n).padStart(2, "0");

const counts = (values: number[]): Record<string, number> =>
  values.reduce<Record<string, number>>((acc, v) => {
    acc[v] = (acc[v] ?? 0) + 1;
    return acc;
  }, {});

const quantile = (sorted: number[], q: number): number =>
  sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];

const seasonCounts: number[] = [];
const restCounts: number[] = [];
const seasonScores: number[] = [];
const allScores: number[] = [];
let noNext = 0;
const THRESHOLDS = [3, 3.5, 4, 4.5, 5];
const byThreshold: Record<number, number[]> = Object.fromEntries(
  THRESHOLDS.map((t) => [t, []])
);

for (let i = 0; i < SAMPLE; i += 1) {
  const year = pick(1975, 2008);
  const input = {
    name: "s",
    birthDate: `${year}-${pad(pick(1, 12))}-${pad(pick(1, 28))}`,
    birthTime: `${pad(pick(0, 23))}:${pad(pick(0, 59))}`,
    gender: rand() < 0.5 ? ("male" as const) : ("female" as const),
    calendarType: "solar" as const,
  };
  const chart = generateZiweiChart(input);
  const dayun = calculateDayun(chart);
  const timeline = buildLoveSeasonTimeline(chart, dayun, year, NOW);
  seasonCounts.push(timeline.years.filter((y) => y.kind === "season").length);
  restCounts.push(timeline.years.filter((y) => y.kind === "rest").length);
  if (!timeline.next && !timeline.inSeasonNow) noNext += 1;
  const perT: Record<number, number> = Object.fromEntries(
    THRESHOLDS.map((t) => [t, 0])
  );
  for (const y of timeline.years) {
    const s = scoreLoveYear(chart, dayun, year, y.year);
    for (const t of THRESHOLDS) {
      if (s.gate && !s.jiToSpouse && s.age >= 21 && s.score >= t) perT[t] += 1;
    }
    allScores.push(s.score);
    if (classifyLoveYear(s).kind === "season") seasonScores.push(s.score);
  }
  for (const t of THRESHOLDS) byThreshold[t].push(perT[t]);
}

const sortedSeason = [...seasonScores].sort((a, b) => a - b);
const avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

console.log(
  JSON.stringify(
    {
      sample: SAMPLE,
      seasonsByThreshold: Object.fromEntries(
        THRESHOLDS.map((t) => [
          t,
          { avg: avg(byThreshold[t]).toFixed(2), dist: counts(byThreshold[t]) },
        ])
      ),
      seasonsPer10y: {
        avg: avg(seasonCounts).toFixed(2),
        dist: counts(seasonCounts),
      },
      restPer10y: { avg: avg(restCounts).toFixed(2), dist: counts(restCounts) },
      noNextSeasonWithin14y: noNext,
      seasonScore: {
        dist: counts(seasonScores),
        q33: quantile(sortedSeason, 1 / 3),
        q67: quantile(sortedSeason, 2 / 3),
        q90: quantile(sortedSeason, 0.9),
      },
      allYearScore: counts(allScores),
    },
    null,
    2
  )
);
