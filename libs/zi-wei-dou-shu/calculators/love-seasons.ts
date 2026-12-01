import KoreanLunarCalendar from "korean-lunar-calendar";

import { SIHUA_TABLE } from "../constants/sihua-table";
import type { BranchIndex, Palace, StemIndex, ZiweiChart } from "../types";

import type { DayunPeriod, DayunResult } from "./dayun";
import { calculateHongluan, calculateTianxi } from "./minor-stars";
import { getYearStemBranch } from "./yearly";

// ============================================================
// 연애 운세 v2 시기 계산. 설계: specs/love-fortune-v2.md §3 2장
// - 인연 시즌(10년): 유년 홍란·천희를 "본명" 궁과 비교한다. v1은 유년 궁과 비교해
//   홀짝이 늘 어긋나 한 번도 참이 되지 않았다.
// - 해의 경계는 음력 설(정월 초하루). 『全書』 "斗君，正月初一日管事".
// - 나이는 대운과 같은 세는 나이(태어난 해 = 1세).
// ============================================================

const mod12 = (n: number): BranchIndex => (((n % 12) + 12) % 12) as BranchIndex;

const palaceAt = (chart: ZiweiChart, branch: number): Palace | undefined =>
  chart.palaces.find((p) => p.branch === mod12(branch));

const branchOf = (chart: ZiweiChart, name: string): BranchIndex | undefined =>
  chart.palaces.find((p) => p.name === name)?.branch;

/** 별 이름 → 그 별이 앉은 본명 궁 이름 (주성·보조성 모두) */
const starPalaceOf = (chart: ZiweiChart): Map<string, string> => {
  const map = new Map<string, string>();
  for (const palace of chart.palaces) {
    for (const star of [...palace.mainStars, ...palace.minorStars]) {
      map.set(star.name, palace.name);
    }
  }
  return map;
};

const PEACH_MAIN = new Set(["탐랑", "염정"]);

const hasPeachMain = (palace: Palace | undefined): boolean =>
  !!palace?.mainStars.some((s) => PEACH_MAIN.has(s.name));

type SihuaKind = "화록" | "화권" | "화과" | "화기";

const SIHUA_KEYS: Record<SihuaKind, keyof (typeof SIHUA_TABLE)[0]> = {
  화록: "hualu",
  화권: "huaquan",
  화과: "huake",
  화기: "huaji",
};

/** 천간 사화가 본명 어느 궁에 떨어지는지 */
const sihuaLanding = (
  stem: StemIndex,
  starPalace: Map<string, string>
): Record<SihuaKind, string | undefined> => {
  const row = SIHUA_TABLE[stem];
  return {
    화록: starPalace.get(row[SIHUA_KEYS.화록]),
    화권: starPalace.get(row[SIHUA_KEYS.화권]),
    화과: starPalace.get(row[SIHUA_KEYS.화과]),
    화기: starPalace.get(row[SIHUA_KEYS.화기]),
  };
};

const SPOUSE_SIHUA_POINT: Record<Exclude<SihuaKind, "화기">, number> = {
  화록: 3,
  화권: 2,
  화과: 1.5,
};

/** 근거 코드. 화면·프롬프트 문구는 소비하는 쪽에서 쉬운 말로 바꾼다 */
export type LoveSeasonReason =
  | "yearPeachOnLove"
  | "hongluanOnSpouse"
  | "yearOnSpouse"
  | "sihuaLuToSpouse"
  | "sihuaQuanToSpouse"
  | "sihuaKeToSpouse"
  | "sihuaToMing"
  | "dayunSihuaToSpouse"
  | "peachStarInYear";

export interface LoveYearScore {
  /** 음력 기준 해 (그해 설부터 다음 설 전날까지) */
  year: number;
  /** 세는 나이 */
  age: number;
  score: number;
  /** 규칙 a 또는 b (인연 별이 연애 자리에 드는 해) */
  gate: boolean;
  /** 그해 화기가 부처궁에 떨어짐 */
  jiToSpouse: boolean;
  reasons: LoveSeasonReason[];
}

const findDayun = (dayun: DayunResult, age: number): DayunPeriod | undefined =>
  dayun.periods.find((p) => age >= p.startAge && age <= p.endAge);

export const scoreLoveYear = (
  chart: ZiweiChart,
  dayun: DayunResult,
  birthYear: number,
  year: number
): LoveYearScore => {
  const age = year - birthYear + 1;
  const { stem, branch } = getYearStemBranch(year);
  const starPalace = starPalaceOf(chart);
  const ming = branchOf(chart, "명궁");
  const spouse = branchOf(chart, "부처궁");
  const career = branchOf(chart, "관록궁");
  const love = new Set([ming, spouse, career]);
  const reasons: LoveSeasonReason[] = [];
  let score = 0;

  // a. 유년 홍란·천희가 본명 명궁·부처궁·관록궁에 듦
  const hong = calculateHongluan(branch);
  const xi = calculateTianxi(branch);
  const peachOnLove = love.has(hong) || love.has(xi);
  if (peachOnLove) {
    score += 2;
    reasons.push("yearPeachOnLove");
    if (hong === spouse || hong === ming) {
      score += 1;
      reasons.push("hongluanOnSpouse");
    }
  }

  // b. 유년 지지 = 본명 부처궁 지지
  const yearOnSpouse = branch === spouse;
  if (yearOnSpouse) {
    score += 2;
    reasons.push("yearOnSpouse");
  }

  // c. 유년 천간 사화 착지 (부처궁 전부, 명궁 절반)
  const landing = sihuaLanding(stem, starPalace);
  const reasonOf: Record<Exclude<SihuaKind, "화기">, LoveSeasonReason> = {
    화록: "sihuaLuToSpouse",
    화권: "sihuaQuanToSpouse",
    화과: "sihuaKeToSpouse",
  };
  for (const kind of ["화록", "화권", "화과"] as const) {
    if (landing[kind] === "부처궁") {
      score += SPOUSE_SIHUA_POINT[kind];
      reasons.push(reasonOf[kind]);
    } else if (landing[kind] === "명궁") {
      score += SPOUSE_SIHUA_POINT[kind] / 2;
      if (!reasons.includes("sihuaToMing")) reasons.push("sihuaToMing");
    }
  }
  const jiToSpouse = landing.화기 === "부처궁";

  // d. 대운 천간 사화의 부처궁 착지 ×0.5
  const period = findDayun(dayun, age);
  if (period) {
    const dayunLanding = sihuaLanding(period.stemIndex, starPalace);
    const dayunPoint = (["화록", "화권", "화과"] as const).reduce(
      (sum, kind) =>
        dayunLanding[kind] === "부처궁"
          ? sum + SPOUSE_SIHUA_POINT[kind] * 0.5
          : sum,
      0
    );
    if (dayunPoint > 0) {
      score += dayunPoint;
      reasons.push("dayunSihuaToSpouse");
    }
  }

  // e. 유년 명궁 또는 유년 부처궁에 탐랑·염정
  if (
    hasPeachMain(palaceAt(chart, branch)) ||
    hasPeachMain(palaceAt(chart, branch - 2))
  ) {
    score += 1;
    reasons.push("peachStarInYear");
  }

  return {
    year,
    age,
    score,
    gate: peachOnLove || yearOnSpouse,
    jiToSpouse,
    reasons,
  };
};

/** 시즌 판정: (a 또는 b) + 합계 3.5 이상 + 그해 화기가 부처궁이 아님. 3이면 600명 중 절반이 10년에 딱 3번(평균 2.88)이라 비교가 안 됐고, 3.5에서 평균 1.94·0~5번으로 퍼졌다 */
export const SEASON_MIN_SCORE = 3.5;
/** 강도 구간. 600명 × 10년 실측에서 시즌 1,164개가 ★ 39% · ★★ 38% · ★★★ 23%로 나뉜다 (scripts/fortune-quality/love-season-distribution.ts) */
export const SEASON_STAR_BANDS = { two: 4.5, three: 6 } as const;
/** 세는 나이 21세(만 20세) 이전은 시즌에서 뺀다 */
export const SEASON_MIN_AGE = 21;
/** 『全書』 "三十年前為吉曜 五十年後不相宜": 50세 이후 시즌은 동반자·안정의 해로 표현 */
export const SEASON_MATURE_AGE = 50;

export interface LoveSeasonYear {
  year: number;
  age: number;
  kind: "season" | "rest" | "none";
  stars: 0 | 1 | 2 | 3;
  mature: boolean;
  reasons: LoveSeasonReason[];
}

const starsOf = (score: number): 1 | 2 | 3 =>
  score >= SEASON_STAR_BANDS.three ? 3 : score >= SEASON_STAR_BANDS.two ? 2 : 1;

export const classifyLoveYear = (s: LoveYearScore): LoveSeasonYear => {
  const base = {
    year: s.year,
    age: s.age,
    mature: s.age > SEASON_MATURE_AGE,
    reasons: s.reasons,
  };
  if (s.jiToSpouse) return { ...base, kind: "rest", stars: 0 };
  if (s.age >= SEASON_MIN_AGE && s.gate && s.score >= SEASON_MIN_SCORE) {
    return { ...base, kind: "season", stars: starsOf(s.score) };
  }
  return { ...base, kind: "none", stars: 0 };
};

// ------------------------------------------------------------
// 음력 설 (한국 시간). 2027년 설은 양력 2월 7일이다 (중국은 2월 6일).
// ------------------------------------------------------------

/** 그해 음력 정월 초하루의 한국 시간 0시 (epoch ms) */
export const lunarNewYearKst = (year: number): number => {
  const calendar = new KoreanLunarCalendar();
  calendar.setLunarDate(year, 1, 1, false);
  const { year: y, month, day } = calendar.getSolarCalendar();
  return Date.UTC(y, month - 1, day) - 9 * 60 * 60 * 1000;
};

/** 지금이 속한 음력 해 */
export const currentLunarYear = (now: number): number => {
  const solarYear = new Date(now + 9 * 60 * 60 * 1000).getUTCFullYear();
  return now >= lunarNewYearKst(solarYear) ? solarYear : solarYear - 1;
};

export interface LoveSeasonTimeline {
  /** 지금 음력 해부터 10년 */
  years: LoveSeasonYear[];
  /** 지금 이후 처음 열리는 시즌 (지금 해가 시즌이면 그다음 시즌) */
  next?: { year: number; startsAt: number; stars: 1 | 2 | 3; mature: boolean };
  /** 지금 해가 시즌인가 */
  inSeasonNow: boolean;
}

export const TIMELINE_YEARS = 10;
/** 10년 안에 시즌이 없으면 다음 시즌을 이만큼 더 찾는다 (세는 나이 46세까지) */
const EXTENDED_YEARS = 14;
const EXTENDED_MAX_AGE = 46;

export const buildLoveSeasonTimeline = (
  chart: ZiweiChart,
  dayun: DayunResult,
  birthYear: number,
  now: number
): LoveSeasonTimeline => {
  const start = currentLunarYear(now);
  const classify = (year: number) =>
    classifyLoveYear(scoreLoveYear(chart, dayun, birthYear, year));
  const years = Array.from({ length: TIMELINE_YEARS }, (_, i) =>
    classify(start + i)
  );
  const inSeasonNow = years[0]?.kind === "season";
  let next = years.slice(1).find((y) => y.kind === "season");
  if (!next) {
    for (let i = TIMELINE_YEARS; i < EXTENDED_YEARS; i += 1) {
      const year = classify(start + i);
      if (year.age > EXTENDED_MAX_AGE) break;
      if (year.kind === "season") {
        next = year;
        break;
      }
    }
  }
  return {
    years,
    inSeasonNow,
    ...(next && next.stars > 0
      ? {
          next: {
            year: next.year,
            startsAt: lunarNewYearKst(next.year),
            stars: next.stars as 1 | 2 | 3,
            mature: next.mature,
          },
        }
      : {}),
  };
};
