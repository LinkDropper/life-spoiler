import { LOVE_PLACE_REGIONS, pickLovePlaces, projectPins } from "../love-map";
import { LOVE_PLACES } from "../love-places";
import type { LovePlaceSlot } from "@/libs/zi-wei-dou-shu/calculators/love-fortune-facts";

const SLOTS: LovePlaceSlot[] = [
  { type: "food", kind: "lasting", place: "맛집", reading: "" },
  { type: "culture", kind: "lasting", place: "문화", reading: "" },
  { type: "exercise", kind: "short", place: "운동", reading: "" },
];

describe("인연 지도 장소 고르기", () => {
  it("같은 명반·같은 지역이면 같은 장소다", () => {
    const a = pickLovePlaces(SLOTS, "capital", "2003-08-08|16:40|solar");
    const b = pickLovePlaces(SLOTS, "capital", "2003-08-08|16:40|solar");
    expect(a.map((p) => p.place.name)).toEqual(b.map((p) => p.place.name));
  });

  it("모든 지역에서 칸마다 서로 다른 장소가 나온다", () => {
    for (const region of LOVE_PLACE_REGIONS) {
      const picked = pickLovePlaces(SLOTS, region, "seed");
      expect(picked).toHaveLength(SLOTS.length);
      expect(new Set(picked.map((p) => p.place.name)).size).toBe(SLOTS.length);
    }
  });

  it("명반이 다르면 다른 장소가 나올 수 있다 (목록에서 고르게 고른다)", () => {
    const names = new Set(
      Array.from(
        { length: 40 },
        (_, i) =>
          pickLovePlaces(SLOTS.slice(0, 1), "capital", `seed-${i}`)[0]?.place
            .name
      )
    );
    expect(names.size).toBeGreaterThan(3);
  });

  it("지도 핀은 그림 안(0~1)에 놓이고 서로 겹치지 않는다", () => {
    for (const region of LOVE_PLACE_REGIONS) {
      for (const seed of ["a", "b", "c", "d"]) {
        const places = pickLovePlaces(SLOTS, region, seed).map((p) => p.place);
        const pins = projectPins(places);
        for (let i = 0; i < pins.length; i += 1) {
          expect(pins[i].x).toBeGreaterThanOrEqual(0);
          expect(pins[i].x).toBeLessThanOrEqual(1);
          expect(pins[i].y).toBeGreaterThanOrEqual(0);
          expect(pins[i].y).toBeLessThanOrEqual(1);
          for (let j = 0; j < i; j += 1) {
            expect(
              Math.hypot(pins[i].x - pins[j].x, pins[i].y - pins[j].y)
            ).toBeGreaterThan(0.1);
          }
        }
      }
    }
  });

  it("장소 목록은 지역 × 유형마다 4곳 이상이다", () => {
    for (const region of LOVE_PLACE_REGIONS) {
      for (const list of Object.values(LOVE_PLACES[region])) {
        expect(list.length).toBeGreaterThanOrEqual(4);
      }
    }
  });
});
