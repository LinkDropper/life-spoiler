/**
 * 연애 유형 14종 희소성 (명궁 주성 빈도) 계산. LLM 호출 없음.
 *
 * 실행 (저장소 루트):
 *   pnpm exec ts-node -r tsconfig-paths/register \
 *     -O '{"module":"commonjs","moduleResolution":"node"}' --transpile-only \
 *     scripts/fortune-quality/love-type-rarity.ts
 *
 * 1975-01-01 ~ 2010-12-31 모든 날짜 × 12시진(각 시진 가운데 시각)의 명반을 만들어
 * 명궁 주성(빈 궁이면 대궁에서 빌린 주성, 화면과 같은 규칙)의 빈도를 센다.
 * 주성이 둘이면 첫째 별(연애 유형 기준과 같음)로 센다. 성별은 명궁 주성에 영향이 없다.
 * 결과를 LOVE_TYPE_RARITY 상수로 옮긴다.
 */

import { getEffectiveMainStars } from "@/libs/zi-wei-dou-shu/calculators/empty-palace";
import { generateZiweiChart } from "@/libs/zi-wei-dou-shu/core";

const HOURS = [
  "00:00",
  "02:00",
  "04:00",
  "06:00",
  "08:00",
  "10:00",
  "12:00",
  "14:00",
  "16:00",
  "18:00",
  "20:00",
  "22:00",
];
const pad = (n: number): string => String(n).padStart(2, "0");

const counts = new Map<string, number>();
let total = 0;
const start = Date.UTC(1975, 0, 1);
const end = Date.UTC(2010, 11, 31);
for (let t = start; t <= end; t += 86400000) {
  const d = new Date(t);
  const birthDate = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  for (const birthTime of HOURS) {
    const chart = generateZiweiChart({
      name: "r",
      birthDate,
      birthTime,
      gender: "male",
      calendarType: "solar",
    });
    const ming = chart.palaces.find((p) => p.name === "명궁");
    const star = ming ? getEffectiveMainStars(ming)[0]?.name : undefined;
    const key = star ?? "(없음)";
    counts.set(key, (counts.get(key) ?? 0) + 1);
    total += 1;
  }
}

const rows = [...counts.entries()]
  .sort((a, b) => b[1] - a[1])
  .map(([star, n], i) => ({
    rank: i + 1,
    star,
    n,
    percent: Math.round((n / total) * 1000) / 10,
  }));
console.log(JSON.stringify({ total, rows }, null, 2));
