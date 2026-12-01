import { existsSync } from "fs";
import { join } from "path";

import {
  LOVE_PARTNER_FACTS,
  LOVE_SELF_FACTS,
  PEACH_BLOSSOM_FACTS,
} from "../constants/lifetime-facts";
import {
  LOVE_TYPE_MATCH,
  LOVE_TYPES,
} from "../constants/lifetime-facts/love-deep-facts";
import type { LoveFact } from "../constants/lifetime-facts/types";
import { MAIN_STAR_NAMES } from "../constants/stars";

const FORBIDDEN =
  /(명궁|부처궁|복덕궁|자미|천기|태양|무곡|천동|염정|천부|태음|탐랑|거문|천상|천량|칠살|파군|홍란|천희|화록|화권|화과|화기|운명|대박)/;

const allFacts = (): [string, LoveFact][] => [
  ...MAIN_STAR_NAMES.flatMap((star) => [
    [`self ${star} energy`, LOVE_SELF_FACTS[star].energy] as [string, LoveFact],
    [`self ${star} caution`, LOVE_SELF_FACTS[star].caution] as [
      string,
      LoveFact,
    ],
    [`partner ${star} energy`, LOVE_PARTNER_FACTS[star].energy] as [
      string,
      LoveFact,
    ],
    [`partner ${star} caution`, LOVE_PARTNER_FACTS[star].caution] as [
      string,
      LoveFact,
    ],
  ]),
  ...Object.entries(PEACH_BLOSSOM_FACTS).flatMap(([star, byPalace]) =>
    Object.entries(byPalace).map(
      ([palace, fact]) =>
        [`peach ${star} ${palace}`, fact] as [string, LoveFact]
    )
  ),
];

describe("연애 재료 표", () => {
  it.each(allFacts())("%s: 필드 형식을 지킨다", (_, fact) => {
    expect(fact.judgment.length).toBeLessThanOrEqual(40);
    expect(fact.judgment).not.toMatch(FORBIDDEN);
    expect(fact.cues.length).toBeGreaterThanOrEqual(3);
    expect(fact.cues.length).toBeLessThanOrEqual(4);
    for (const cue of fact.cues) {
      expect(cue.length).toBeLessThanOrEqual(15);
      expect(cue).not.toMatch(/(요|다)\.?$/);
    }
    expect(fact.voice.length).toBeLessThanOrEqual(25);
    expect(fact.voice).not.toMatch(/["“”]/);
    expect(fact.avoid.length).toBeGreaterThan(0);
  });

  it("한 별의 강점과 주의는 서로 다른 관점을 맡는다", () => {
    for (const star of MAIN_STAR_NAMES) {
      for (const table of [LOVE_SELF_FACTS, LOVE_PARTNER_FACTS]) {
        expect(table[star].energy.lens).not.toBe(table[star].caution.lens);
      }
    }
  });
});

describe("LOVE_TYPES (연애 유형 14종)", () => {
  const types = MAIN_STAR_NAMES.map((star) => LOVE_TYPES[star]);

  it("주성 14개마다 번호 1~14가 하나씩 붙는다", () => {
    expect(types.map((t) => t.no).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 14 }, (_, i) => i + 1)
    );
  });

  it("유형명과 이미지는 겹치지 않는다", () => {
    expect(new Set(types.map((t) => t.name)).size).toBe(14);
    expect(new Set(types.map((t) => t.image)).size).toBe(14);
  });

  it("이미지 파일이 public/images/love/types에 있다", () => {
    for (const t of types) {
      expect(
        existsSync(
          join(process.cwd(), "public/images/love/types", `${t.image}.png`)
        )
      ).toBe(true);
    }
  });

  it("유형명·한 줄·태그에 자미두수 용어를 쓰지 않는다", () => {
    for (const t of types) {
      expect([t.name, t.line, ...t.tags].join(" ")).not.toMatch(FORBIDDEN);
    }
  });
});

describe("LOVE_TYPE_MATCH (잘 맞는·안 맞는 유형)", () => {
  it("자기 자신이나 good과 같은 유형을 bad로 두지 않는다", () => {
    for (const star of MAIN_STAR_NAMES) {
      const { good, bad } = LOVE_TYPE_MATCH[star];
      expect(good).not.toBe(star);
      expect(bad).not.toBe(star);
      expect(bad).not.toBe(good);
    }
  });

  it("잘 맞는 유형은 서로 짝이다", () => {
    for (const star of MAIN_STAR_NAMES) {
      expect(LOVE_TYPE_MATCH[LOVE_TYPE_MATCH[star].good].good).toBe(star);
    }
  });

  it("이유 문장에 자미두수 용어를 쓰지 않는다", () => {
    for (const star of MAIN_STAR_NAMES) {
      const { goodWhy, badWhy } = LOVE_TYPE_MATCH[star];
      expect(`${goodWhy} ${badWhy}`).not.toMatch(FORBIDDEN);
    }
  });
});
