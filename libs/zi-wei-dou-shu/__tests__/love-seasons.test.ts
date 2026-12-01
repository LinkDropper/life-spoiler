import { calculateDayun } from "../calculators/dayun";
import {
  buildLoveSeasonTimeline,
  classifyLoveYear,
  currentLunarYear,
  lunarNewYearKst,
  scoreLoveYear,
  SEASON_MIN_AGE,
  TIMELINE_YEARS,
} from "../calculators/love-seasons";
import { calculateHongluan, calculateTianxi } from "../calculators/minor-stars";
import { generateZiweiChart } from "../core";
import type { ZiweiInput } from "../types";

const INPUT: ZiweiInput = {
  name: "t",
  birthDate: "2003-08-08",
  birthTime: "16:40",
  gender: "male",
  calendarType: "solar",
};

const kst = (y: number, m: number, d: number, h = 0): number =>
  Date.UTC(y, m - 1, d, h) - 9 * 3600000;

describe("음력 설 (한국 시간)", () => {
  it("2027년 설은 2월 7일이다 (중국은 2월 6일)", () => {
    expect(lunarNewYearKst(2027)).toBe(kst(2027, 2, 7));
  });

  it("설 전날까지는 전 음력 해, 설 0시부터 새 해다", () => {
    expect(currentLunarYear(kst(2027, 2, 6, 23))).toBe(2026);
    expect(currentLunarYear(kst(2027, 2, 7, 0))).toBe(2027);
    expect(currentLunarYear(kst(2027, 1, 1, 12))).toBe(2026);
  });
});

describe("인연 시즌 규칙", () => {
  const chart = generateZiweiChart(INPUT);
  const dayun = calculateDayun(chart);

  it("유년 홍란·천희를 본명 명궁·부처궁·관록궁과 비교한다 (12년에 6번 걸린다)", () => {
    const love = new Set(
      chart.palaces
        .filter((p) => ["명궁", "부처궁", "관록궁"].includes(p.name))
        .map((p) => p.branch)
    );
    const hits = Array.from({ length: 12 }, (_, i) => 2024 + i).filter((y) => {
      const s = scoreLoveYear(chart, dayun, 2003, y);
      return s.reasons.includes("yearPeachOnLove");
    });
    const expected = Array.from({ length: 12 }, (_, i) => 2024 + i).filter(
      (y) => {
        const branch = (((y - 1984) % 12) + 12) % 12;
        return (
          love.has(calculateHongluan(branch as never)) ||
          love.has(calculateTianxi(branch as never))
        );
      }
    );
    expect(hits).toEqual(expected);
    expect(hits.length).toBeGreaterThan(0);
  });

  it("그해 화기가 부처궁이면 점수와 상관없이 쉬는 해다", () => {
    const rest = classifyLoveYear({
      year: 2030,
      age: 28,
      score: 9,
      gate: true,
      jiToSpouse: true,
      reasons: [],
    });
    expect(rest.kind).toBe("rest");
  });

  it("만 20세 이전(세는 나이 21세 미만)은 시즌이 아니다", () => {
    const young = classifyLoveYear({
      year: 2010,
      age: SEASON_MIN_AGE - 1,
      score: 9,
      gate: true,
      jiToSpouse: false,
      reasons: [],
    });
    expect(young.kind).toBe("none");
  });

  it("타임라인은 지금 음력 해부터 10년이고, 다음 시즌은 지금 이후다", () => {
    const now = kst(2026, 12, 1);
    const timeline = buildLoveSeasonTimeline(chart, dayun, 2003, now);
    expect(timeline.years).toHaveLength(TIMELINE_YEARS);
    expect(timeline.years[0]?.year).toBe(2026);
    if (timeline.next) {
      expect(timeline.next.startsAt).toBeGreaterThan(now);
      expect(timeline.next.startsAt).toBe(lunarNewYearKst(timeline.next.year));
    }
  });
});
