import { SIHUA_TABLE } from "../constants/sihua-table";
import type { Palace, StemIndex, ZiweiChart } from "../types";

import type { DayunPeriod, DayunResult } from "./dayun";
import { PALACE_ROLE } from "./love-chart-facts";
import { calculateTianyao, calculateXianchi } from "./love-fortune-facts";
import { currentLunarYear } from "./love-seasons";
import type { LoveSeasonReason } from "./love-seasons";
import { calculateHongluan, calculateTianxi } from "./minor-stars";
import { getYearStemBranch } from "./yearly";

// ============================================================
// 연애 시기 v3 (실험): 대운 먼저, 유년은 그 안에서 발현 시점.
// 삼합파 통변 순서: 대한(10년)의 연애 기상 → 유년 명궁·부처궁에 드는 도화·사화.
// v2는 유년 홍란·천희를 본명 궁에만 대 보는 관문을 먼저 걸어, 명궁 지지(12가지)와
// 달력 연도만으로 시즌이 갈렸다(2026-12-01 검토).
// ============================================================

const mod12 = (n: number): number => ((n % 12) + 12) % 12;

const palaceAt = (chart: ZiweiChart, branch: number): Palace | undefined =>
  chart.palaces.find((p) => p.branch === mod12(branch));

const starsIn = (palace: Palace | undefined): string[] =>
  palace ? [...palace.mainStars, ...palace.minorStars].map((s) => s.name) : [];

const SHA = ["양인", "타라", "화성", "영성", "지공", "지겁"];
const HELPERS = ["좌보", "우필", "문창", "문곡", "천괴", "천월"];

type SihuaKind = "화록" | "화권" | "화과" | "화기";

const landing = (
  chart: ZiweiChart,
  stem: StemIndex
): Record<SihuaKind, { star: string; palace?: Palace }> => {
  const row = SIHUA_TABLE[stem];
  const at = (star: string) => ({
    star,
    palace: chart.palaces.find((p) => starsIn(p).includes(star)),
  });
  return {
    화록: at(row.hualu),
    화권: at(row.huaquan),
    화과: at(row.huake),
    화기: at(row.huaji),
  };
};

export interface SeasonBasis {
  /** 별·궁 이름이 든 근거 (결과 화면용) */
  text: string;
  /** 별·궁 이름 없는 쉬운 말 (프롬프트용) */
  plain: string;
  point: number;
  /** 화면 근거 문구 코드 (v2와 같은 코드·번역을 쓴다). 맞는 문구가 없으면 비움 */
  code?: LoveSeasonReason;
}

export interface DayunClimate {
  startAge: number;
  endAge: number;
  startYear: number;
  endYear: number;
  palaceName: string;
  level: "strong" | "normal" | "weak";
  score: number;
  basis: SeasonBasis[];
}

export const scoreDayunClimate = (
  chart: ZiweiChart,
  period: DayunPeriod,
  birthYear: number
): DayunClimate => {
  const basis: SeasonBasis[] = [];
  const push = (point: number, text: string, plain: string) =>
    basis.push({ point, text, plain });
  const dm = period.palace;
  const ds = palaceAt(chart, period.branchIndex - 2);
  const natalSpouse = chart.palaces.find((p) => p.name === "부처궁");

  if (dm.name === "부처궁") {
    push(
      3,
      "대운 명궁이 본명 부처궁(대한 행부처): 연애·결혼이 이 10년의 큰 주제",
      "이 10년은 운의 중심이 연애 자리 위를 지나요. 연애와 결혼이 10년의 큰 주제예요"
    );
  }
  if (ds?.name === "명궁") {
    push(
      1.5,
      "대운 부처궁이 본명 명궁: 연애가 나를 바꾸는 10년",
      "이 10년은 연애 자리가 내 자리와 겹쳐 연애가 나를 크게 바꿔요"
    );
  }
  const dsStars = starsIn(ds);
  for (const star of ["탐랑", "염정"]) {
    if (dsStars.includes(star)) {
      push(
        1,
        `대운 부처궁에 ${star}(끌림의 별)`,
        "이 10년의 연애 자리에 끌림이 강한 별이 있어요"
      );
    }
  }
  for (const star of ["홍란", "천희"]) {
    if (dsStars.includes(star)) {
      push(
        1.5,
        `대운 부처궁에 ${star}(정도화)`,
        "이 10년의 연애 자리에 정식 인연의 별이 있어요"
      );
    }
  }
  const helpers = HELPERS.filter((s) => dsStars.includes(s));
  if (helpers.length) {
    push(
      Math.min(1.5, helpers.length * 0.5),
      `대운 부처궁에 길성 ${helpers.join("·")}`,
      "이 10년의 연애 자리에 도와주는 별이 있어 인연이 잘 이어져요"
    );
  }
  const sha = SHA.filter((s) => dsStars.includes(s));
  if (sha.length) {
    push(
      -0.5 * sha.length,
      `대운 부처궁에 살성 ${sha.join("·")}`,
      "이 10년의 연애 자리에 부딪힘의 별이 있어 다툼이 잦을 수 있어요"
    );
  }
  const natalSihua = [...(ds?.mainStars ?? []), ...(ds?.minorStars ?? [])]
    .map((s) => s.sihua)
    .filter(Boolean);
  if (natalSihua.includes("화록")) {
    push(
      1,
      "대운 부처궁에 생년 화록",
      "이 10년의 연애 자리가 타고나길 잘 풀리는 자리예요"
    );
  }
  if (natalSihua.includes("화기")) {
    push(
      -1.5,
      "대운 부처궁에 생년 화기",
      "이 10년의 연애 자리에 타고난 걸림이 있어요"
    );
  }

  const fly = landing(chart, period.stemIndex);
  const POINT: Record<SihuaKind, number> = {
    화록: 2,
    화권: 1,
    화과: 1,
    화기: -2,
  };
  const PLAIN: Record<SihuaKind, string> = {
    화록: "이 10년의 운이 연애 쪽을 잘 풀리게 밀어 줘요",
    화권: "이 10년은 연애에서 내가 주도하게 돼요",
    화과: "이 10년은 연애가 주변에 좋게 알려져요",
    화기: "이 10년은 연애에 마음이 걸리는 일이 생기기 쉬워요",
  };
  for (const kind of ["화록", "화권", "화과", "화기"] as const) {
    const target = fly[kind].palace;
    if (!target) continue;
    if (ds && target.branch === ds.branch) {
      push(
        POINT[kind],
        `대운 ${kind}(${fly[kind].star})가 대운 부처궁에`,
        PLAIN[kind]
      );
    } else if (natalSpouse && target.branch === natalSpouse.branch) {
      push(
        POINT[kind] / 2,
        `대운 ${kind}(${fly[kind].star})가 본명 부처궁에`,
        PLAIN[kind]
      );
    }
  }

  const score = basis.reduce((sum, b) => sum + b.point, 0);
  return {
    startAge: period.startAge,
    endAge: period.endAge,
    startYear: birthYear + period.startAge - 1,
    endYear: birthYear + period.endAge - 1,
    palaceName: dm.name,
    level: score >= 3 ? "strong" : score >= 1 ? "normal" : "weak",
    score,
    basis,
  };
};

export type SeasonKindV3 = "serious" | "spark" | "rest" | "none";

export interface LoveSeasonV3Year {
  year: number;
  age: number;
  kind: SeasonKindV3;
  stars: 0 | 1 | 2 | 3;
  score: number;
  mature: boolean;
  dayunLevel: DayunClimate["level"];
  basis: SeasonBasis[];
}

const DAYUN_BONUS: Record<DayunClimate["level"], number> = {
  strong: 1.5,
  normal: 0.5,
  weak: -1,
};

/** 600명 실측: 4.5에서 10년 평균 2.9개(대운 강함 4.2 / 보통 3.2 / 약함 1.9), 0개 8% */
export const SEASON_V3_MIN = 4.5;
const BANDS = { two: 5.5, three: 7 };

export const scoreLoveYearV3 = (
  chart: ZiweiChart,
  climate: DayunClimate,
  period: DayunPeriod,
  birthYear: number,
  year: number
): LoveSeasonV3Year => {
  const age = year - birthYear + 1;
  const { stem, branch } = getYearStemBranch(year);
  const basis: SeasonBasis[] = [];
  const push = (
    point: number,
    text: string,
    plain: string,
    code?: LoveSeasonReason
  ) => basis.push({ point, text, plain, ...(code ? { code } : {}) });

  const natalMing = chart.palaces.find((p) => p.name === "명궁")!;
  const natalSpouse = chart.palaces.find((p) => p.name === "부처궁")!;
  const ds = mod12(period.branchIndex - 2);
  const yMing = palaceAt(chart, branch);
  const ySpouse = palaceAt(chart, branch - 2);
  const loveSpots = new Set([
    natalMing.branch,
    natalSpouse.branch,
    ds,
    period.branchIndex,
  ]);
  const spouseSpots = new Set([natalSpouse.branch, ds, mod12(branch - 2)]);
  let righteous = false;

  // 1. 유년 명궁·부처궁에 본명 도화가 있음 (流年命宮逢紅鸞 계열)
  const natalPeach: Record<string, number> = {
    천요: calculateTianyao(chart.lunarDate.month),
    함지: calculateXianchi(chart.lunarDate.yearBranch),
  };
  for (const p of chart.palaces) {
    for (const s of p.minorStars) {
      if (s.name === "홍란" || s.name === "천희") natalPeach[s.name] = p.branch;
    }
  }
  const yearSpots = [branch, mod12(branch - 2)];
  const metRighteous = ["홍란", "천희"].filter((s) =>
    yearSpots.includes(natalPeach[s])
  );
  if (metRighteous.length) {
    righteous = true;
    const where = palaceAt(chart, natalPeach[metRighteous[0]])?.name ?? "";
    const role = (PALACE_ROLE[where] ?? "").replace(/\(.*\)/, "");
    push(
      1.5,
      `그해 명궁·부처궁이 본명 ${metRighteous.join("·")} 자리(${where})를 지남`,
      `그해 운이 정식 인연의 별이 있는 ${role}를 지나요. 그 자리의 일로 인연이 와요`,
      "hongluanOnSpouse"
    );
  }
  const metSide = ["천요", "함지"].filter((s) =>
    yearSpots.includes(natalPeach[s])
  );
  const peachMain = ["탐랑", "염정"].filter(
    (s) => starsIn(yMing).includes(s) || starsIn(ySpouse).includes(s)
  );
  if (metSide.length || peachMain.length) {
    push(
      1,
      `그해 명궁·부처궁에 ${[...metSide, ...peachMain].join("·")}`,
      "그해 운이 끌림의 별이 있는 자리를 지나요",
      peachMain.length ? "peachStarInYear" : undefined
    );
  }

  // 2. 유년 홍란·천희가 본명·대운 부처궁에 들면 정식 인연, 명궁에 들면 끌림만
  const moving = [
    ["홍란", calculateHongluan(branch)],
    ["천희", calculateTianxi(branch)],
  ] as const;
  const toSpouse = moving.filter(
    ([, b]) => b === natalSpouse.branch || b === ds
  );
  const toMing = moving.filter(
    ([, b]) => b === natalMing.branch || b === period.branchIndex
  );
  if (toSpouse.length) {
    righteous = true;
    push(
      2,
      `유년 ${toSpouse.map(([s]) => s).join("·")}가 본명·대운 부처궁에 듦`,
      "그해 정식 인연의 별이 연애 자리로 들어와요",
      "yearPeachOnLove"
    );
  } else if (toMing.length) {
    push(
      1,
      `유년 ${toMing.map(([s]) => s).join("·")}가 본명·대운 명궁에 듦`,
      "그해 인연의 별이 내 자리로 들어와 눈에 잘 띄어요",
      "sihuaToMing"
    );
  }
  if (loveSpots.has(calculateXianchi(branch))) {
    push(
      1,
      "유년 함지가 본명·대운 명궁/부처궁에 듦",
      "그해 설렘의 별이 연애 자리로 들어와요"
    );
  }

  // 3. 유년 사화
  const fly = landing(chart, stem);
  const luHit = fly.화록.palace && spouseSpots.has(fly.화록.palace.branch);
  // 쉬는 해는 유년·본명 부처궁의 화기만. 대운 부처궁 화기는 감점만 한다
  const jiHit =
    fly.화기.palace &&
    [natalSpouse.branch, mod12(branch - 2)].includes(fly.화기.palace.branch);
  if (!jiHit && fly.화기.palace?.branch === ds) {
    push(
      -1.5,
      `유년 화기(${fly.화기.star})가 대운 부처궁에`,
      "그해 연애에 마음이 걸리는 일이 생기기 쉬워요"
    );
  }
  if (luHit) {
    push(
      2,
      `유년 화록(${fly.화록.star})이 연인 자리에`,
      "그해 연애 쪽 일이 잘 풀려요",
      "sihuaLuToSpouse"
    );
  } else if (
    fly.화록.palace &&
    [natalMing.branch, branch].includes(fly.화록.palace.branch)
  ) {
    push(
      1,
      `유년 화록(${fly.화록.star})이 명궁에`,
      "그해 내 매력이 눈에 잘 띄어요",
      "sihuaToMing"
    );
  }
  if (fly.화권.palace && spouseSpots.has(fly.화권.palace.branch)) {
    push(
      1,
      `유년 화권(${fly.화권.star})이 연인 자리에`,
      "그해 연애에서 내가 먼저 이끌게 돼요",
      "sihuaQuanToSpouse"
    );
  }
  if (fly.화과.palace && spouseSpots.has(fly.화과.palace.branch)) {
    push(
      1,
      `유년 화과(${fly.화과.star})가 연인 자리에`,
      "그해 연애가 주변에 좋게 알려져요",
      "sihuaKeToSpouse"
    );
  }

  // 4. 그해가 연인 자리를 곧장 비춤
  if (branch === natalSpouse.branch || branch === ds) {
    push(
      1,
      "유년 지지가 본명·대운 부처궁",
      "그해 운이 연애 자리를 곧장 비춰요",
      "yearOnSpouse"
    );
  }

  // 5. 대운 기상
  push(
    DAYUN_BONUS[climate.level],
    `대운 연애 기상 ${climate.level === "strong" ? "강함" : climate.level === "normal" ? "보통" : "약함"}`,
    climate.level === "strong"
      ? "연애 운이 강한 10년 안이에요"
      : climate.level === "weak"
        ? "연애 운이 약한 10년 안이에요"
        : "연애 운이 보통인 10년 안이에요",
    climate.level === "strong" ? "dayunSihuaToSpouse" : undefined
  );

  const score = basis.reduce((sum, b) => sum + b.point, 0);
  const base = {
    year,
    age,
    score,
    mature: age > 50,
    dayunLevel: climate.level,
  };
  if (jiHit && !luHit) {
    return {
      ...base,
      kind: "rest",
      stars: 0,
      basis: [
        ...basis,
        {
          point: 0,
          text: `유년 화기(${fly.화기.star})가 연인 자리에`,
          plain: "그해 연애 자리에 걸림의 기운이 들어 서운함이 쌓이기 쉬워요",
        },
      ],
    };
  }
  if (age < 21 || score < SEASON_V3_MIN) {
    return { ...base, kind: "none", stars: 0, basis };
  }
  return {
    ...base,
    kind: righteous ? "serious" : "spark",
    stars: score >= BANDS.three ? 3 : score >= BANDS.two ? 2 : 1,
    basis,
  };
};

export interface LoveSeasonV3Timeline {
  climates: DayunClimate[];
  years: LoveSeasonV3Year[];
}

export const buildLoveSeasonTimelineV3 = (
  chart: ZiweiChart,
  dayun: DayunResult,
  birthYear: number,
  now: number,
  span = 10
): LoveSeasonV3Timeline => {
  const start = currentLunarYear(now);
  const climateCache = new Map<number, DayunClimate>();
  const years: LoveSeasonV3Year[] = [];
  for (let i = 0; i < span; i += 1) {
    const year = start + i;
    const age = year - birthYear + 1;
    const period = dayun.periods.find(
      (p) => age >= p.startAge && age <= p.endAge
    );
    if (!period) continue;
    const climate =
      climateCache.get(period.index) ??
      scoreDayunClimate(chart, period, birthYear);
    climateCache.set(period.index, climate);
    years.push(scoreLoveYearV3(chart, climate, period, birthYear, year));
  }
  return { climates: [...climateCache.values()], years };
};
