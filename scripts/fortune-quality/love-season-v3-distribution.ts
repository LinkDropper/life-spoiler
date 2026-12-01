/**
 * 연애 시기 v3(대운 우선) 분포 측정 (LLM 호출 없음)
 * pnpm exec ts-node -r tsconfig-paths/register -O '{"module":"commonjs","moduleResolution":"node"}' \
 *   --transpile-only scripts/fortune-quality/love-season-v3-distribution.ts [표본 수]
 * 21세 이상 해만 센다. 임계값별 10년 시즌 수와, 대운 기상별 시즌 수를 본다.
 */
import { calculateDayun } from "@/libs/zi-wei-dou-shu/calculators/dayun";
import { lunarNewYearKst } from "@/libs/zi-wei-dou-shu/calculators/love-seasons";
import { buildLoveSeasonTimelineV3 } from "@/libs/zi-wei-dou-shu/calculators/love-seasons-v3";
import { generateZiweiChart } from "@/libs/zi-wei-dou-shu/core";

const SAMPLE = Number(process.argv[2] ?? 600);
const NOW = lunarNewYearKst(2026) + 300 * 24 * 60 * 60 * 1000;
let seed = 20261130;
const rand = () => (
  (seed = (seed * 1103515245 + 12345) % 2147483648),
  seed / 2147483648
);
const pick = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));
const pad = (n: number) => String(n).padStart(2, "0");
const T = [3.5, 4, 4.5, 5, 5.5, 6];
const per: Record<number, number[]> = Object.fromEntries(T.map((t) => [t, []]));
const byLevel: Record<string, Record<number, number[]>> = {};
const levelCount: Record<string, number> = {};
const rests: number[] = [];
const scores: number[] = [];
let righteousShare = 0,
  total = 0;
for (let i = 0; i < SAMPLE; i += 1) {
  const year = pick(1975, 2005);
  const chart = generateZiweiChart({
    name: "s",
    birthDate: `${year}-${pad(pick(1, 12))}-${pad(pick(1, 28))}`,
    birthTime: `${pad(pick(0, 23))}:${pad(pick(0, 59))}`,
    gender: rand() < 0.5 ? "male" : "female",
    calendarType: "solar",
  });
  const t = buildLoveSeasonTimelineV3(chart, calculateDayun(chart), year, NOW);
  const lvl = t.years[0]?.dayunLevel ?? "weak";
  levelCount[lvl] = (levelCount[lvl] ?? 0) + 1;
  byLevel[lvl] ??= Object.fromEntries(T.map((x) => [x, []]));
  rests.push(t.years.filter((y) => y.kind === "rest").length);
  for (const th of T) {
    const n = t.years.filter(
      (y) => y.kind !== "rest" && y.age >= 21 && y.score >= th
    ).length;
    per[th].push(n);
    byLevel[lvl][th].push(n);
  }
  for (const y of t.years)
    if (y.kind !== "rest" && y.age >= 21) scores.push(y.score);
  for (const y of t.years)
    if (y.kind === "serious" || y.kind === "spark") {
      total++;
      if (y.kind === "serious") righteousShare++;
    }
}
const avg = (a: number[]) =>
  +(a.reduce((s, v) => s + v, 0) / a.length).toFixed(2);
const zero = (a: number[]) => a.filter((v) => v === 0).length;
console.log(
  "dayun levels",
  levelCount,
  "rest avg",
  avg(rests),
  "serious share",
  (righteousShare / total).toFixed(2)
);
for (const th of T)
  console.log(
    "T",
    th,
    "avg",
    avg(per[th]),
    "zero",
    zero(per[th]),
    Object.entries(byLevel)
      .map(([l, m]) => `${l}:${avg(m[th])}`)
      .join(" ")
  );
const s = [...scores].sort((a, b) => a - b);
console.log(
  "score quantiles",
  [0.5, 0.7, 0.8, 0.9, 0.95].map((q) => s[Math.floor(q * s.length)])
);
