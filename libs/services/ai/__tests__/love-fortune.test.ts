import { pickLovePlaces } from "@/libs/fortune/love-map";
import { calculateDayun } from "@/libs/zi-wei-dou-shu/calculators/dayun";
import { buildLoveFactSheet } from "@/libs/zi-wei-dou-shu/calculators/love-fortune-facts";
import {
  LOVE_PERSON_CUES,
  LOVE_SELF_CUES,
} from "@/libs/zi-wei-dou-shu/constants/lifetime-facts/love-section-cues";
import { MAIN_STAR_NAMES } from "@/libs/zi-wei-dou-shu/constants/stars";
import { generateZiweiChart } from "@/libs/zi-wei-dou-shu/core";
import type { ZiweiInput } from "@/libs/zi-wei-dou-shu/types";

import { findOutputViolations } from "../output-validator";
import {
  formatCouplePartnerKo,
  formatGuestKo,
  formatManualKo,
  formatPartnerKo,
  formatPlacesKo,
  formatPrescriptionKo,
  formatSeasonsKo,
  formatSomeKo,
  formatTraitsKo,
} from "../love-fact-format";
import type { LoveGuest } from "../love-fact-format";
import { loveSectionsFor, loveValidatorFor } from "../love-interpreter";
import { loveUserPromptKo } from "../prompts/love-ko";
import type { LoveFrame } from "../prompts/love-ko";

const INPUT = {
  name: "t",
  birthDate: "2003-08-08",
  birthTime: "16:40",
  gender: "male",
  calendarType: "solar",
} as ZiweiInput;

const GUEST: LoveGuest = {
  gender: "male",
  age: 23,
  relationshipStatus: "solo",
  currentYear: 2026,
};

/** 2026-12-01 한국 시간 (음력 2026년) */
const NOW = Date.UTC(2026, 11, 1) - 9 * 3600000;

const sheetOf = () => {
  const chart = generateZiweiChart(INPUT);
  return buildLoveFactSheet(chart, {
    birthYear: 2003,
    now: NOW,
    dayun: calculateDayun(chart),
  });
};

const placesOf = (sheet: ReturnType<typeof sheetOf>) =>
  pickLovePlaces(sheet.places, "capital", "seed");

const DATING: LoveGuest = { ...GUEST, relationshipStatus: "dating" };
const MARRIED: LoveGuest = { ...GUEST, relationshipStatus: "married" };

describe("buildLoveFactSheet", () => {
  it("같은 명반이면 같은 라벨·좌표·시즌을 낸다", () => {
    const a = sheetOf();
    const b = sheetOf();
    expect(a.label).toBe(b.label);
    expect(a.quadrant).toEqual(b.quadrant);
    expect(a.timeline).toEqual(b.timeline);
    expect(a.places).toEqual(b.places);
  });

  it("세 축 점수는 0~100 사이다", () => {
    const sheet = sheetOf();
    for (const axis of [sheet.speed, sheet.expression, sheet.skinship]) {
      expect(axis.score).toBeGreaterThanOrEqual(0);
      expect(axis.score).toBeLessThanOrEqual(100);
    }
  });
});

describe("연애 운세 재료 (LLM 입력)", () => {
  it("장면 단서 표에 별·궁 이름이 없다", () => {
    for (const star of MAIN_STAR_NAMES) {
      const material = {
        self: LOVE_SELF_CUES[star],
        person: LOVE_PERSON_CUES[star],
      };
      expect(findOutputViolations(material, "ko")).toEqual([]);
    }
  });

  it("손님 정보는 나이대로 넘기고 직업·올해는 넘기지 않는다", () => {
    const text = formatGuestKo(GUEST);
    expect(text).toContain("20대 초반");
    expect(text).not.toMatch(/만 \d+세|지금 하는 일|올해/);
  });

  it("썸 재료에 마무리 한 줄 방향이 있다", () => {
    expect(formatSomeKo(sheetOf())).toContain("마무리 한 줄 방향");
  });

  it("연애 성격은 인생 운세 인연 주장과 성격 주장에서 온다", () => {
    const sheet = sheetOf();
    expect(sheet.traits.length).toBeGreaterThanOrEqual(2);
    const all = formatTraitsKo(sheet, ["self", "relation", "core"]);
    for (const trait of sheet.traits) expect(all).toContain(trait.text);
    expect(all).toMatch(/잘 통하는 면|걸리는 면|양면/);

    const self = sheet.traits.filter((t) => t.role === "self");
    const selfOnly = formatTraitsKo(sheet, ["self"]);
    for (const trait of sheet.traits) {
      if (self.length > 0 && trait.role !== "self") {
        expect(selfOnly).not.toContain(trait.text);
      }
    }
  });

  it("장소 재료는 명반으로 정한 실제 장소 이름을 넘긴다", () => {
    const sheet = sheetOf();
    const picked = placesOf(sheet);
    const text = formatPlacesKo(sheet, GUEST, picked);
    for (const { place } of picked) expect(text).toContain(place.name);
    expect(text).not.toMatch(/학교|회사|직장|동아리/);
  });

  it("v2 재료에 검사가 막는 추상어가 없다 (재료에 있으면 출력으로 옮겨진다)", () => {
    const sheet = sheetOf();
    for (const guest of [GUEST, DATING, MARRIED]) {
      const text = [
        formatPartnerKo(sheet),
        formatCouplePartnerKo(sheet, guest),
        formatSeasonsKo(sheet, guest),
        formatPlacesKo(sheet, guest, placesOf(sheet)),
        formatManualKo(sheet),
        formatPrescriptionKo(sheet, guest),
      ].join("\n");
      expect(text).not.toMatch(/흐름|기운|에너지|존재감|중심을 잡/);
    }
  });

  it("처방 재료에 연도를 넘기지 않는다 (연도는 언제 섹션에만)", () => {
    expect(formatPrescriptionKo(sheetOf(), MARRIED)).not.toMatch(/20\d\d/);
  });

  it("연애 중·기혼이면 바람으로 읽히는 성격 문구를 바꾼다", () => {
    const sheet = {
      ...sheetOf(),
      traits: [
        {
          text: "새로운 사람에게 쉽게 마음이 가서 상대에게 불안한 사람으로 보이는 사람",
          role: "relation" as const,
          good: false,
        },
      ],
    };
    expect(formatTraitsKo(sheet, ["relation"])).toContain("새로운 사람에게");
    expect(formatTraitsKo(sheet, ["relation"], true)).not.toContain(
      "새로운 사람에게"
    );
  });
});

describe("연애 상태별 구성 (specs/love-fortune-v2.md §3-A)", () => {
  it("1장은 솔로면 운명의 상대, 연애 중·기혼이면 우리 둘이다", () => {
    expect(loveSectionsFor("solo")[0]).toBe("love_partner");
    expect(loveSectionsFor("dating")[0]).toBe("love_us");
    expect(loveSectionsFor("married")[0]).toBe("love_us");
  });

  it("연애 중·기혼 지시에는 새 사람을 만나는 장면을 쓰지 말라고 하고, 솔로 지시에는 연인이 없다", () => {
    for (const frame of ["dating", "married"] as LoveFrame[]) {
      for (const key of ["love_seasons", "love_places"] as const) {
        expect(loveUserPromptKo(key, frame)).toContain(
          "새 사람을 만나는 장면은 쓰지 마세요"
        );
      }
    }
    for (const key of loveSectionsFor("solo")) {
      expect(loveUserPromptKo(key, "solo")).not.toMatch(/배우자|지금 연인/);
    }
  });
});

describe("loveValidatorFor", () => {
  it("손님·당신 지칭, 나이 옮겨 적기, 직업 가정을 잡는다", () => {
    const output = {
      a: "손님은 먼저 다가가요.",
      b: "만 24세가 되면 바빠져요.",
      c: "퇴근하고 집에 와서 연락해요.",
    };
    expect(
      findOutputViolations(output, "ko", loveValidatorFor()).map((v) => v.code)
    ).toEqual(["THIRD_PERSON", "CONTEXT_MISMATCH", "CONTEXT_MISMATCH"]);
  });

  it("명사에 '해요'를 바로 붙인 깨진 어미를 잡는다", () => {
    const output = { a: "반응이 없으면 혼자 서운해하는 사람해요." };
    expect(
      findOutputViolations(output, "ko", loveValidatorFor()).map((v) => v.code)
    ).toContain("BROKEN_ENDING");
    expect(
      findOutputViolations(
        { a: "서운해하는 사람이에요. 편해요." },
        "ko",
        loveValidatorFor()
      )
    ).toEqual([]);
  });

  it("동작 동사에 '해요'를 붙인 깨진 어미를 잡고, 좋아해요는 그대로 둔다", () => {
    expect(
      findOutputViolations(
        { a: "손끝이 스치면 바로 손을 잡아해요." },
        "ko",
        loveValidatorFor()
      ).map((v) => v.code)
    ).toContain("BROKEN_ENDING");
    expect(
      findOutputViolations({ a: "산책을 좋아해요." }, "ko", loveValidatorFor())
    ).toEqual([]);
  });

  it("캐릭터 이름 속 '읽는 사람'은 잡지 않는다", () => {
    const output = { a: "답장 한 줄을 세 번 다시 읽는 사람이에요." };
    expect(findOutputViolations(output, "ko", loveValidatorFor())).toEqual([]);
  });
});
