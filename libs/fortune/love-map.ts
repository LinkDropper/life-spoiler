import type { LovePlaceSlot } from "@/libs/zi-wei-dou-shu/calculators/love-fortune-facts";

import { LOVE_PLACES } from "./love-places";
import type { LovePlace, LovePlaceRegion } from "./love-places";

// ============================================================
// 인연 지도 · 데이트 지도. 엔진이 정한 장소 유형 칸마다 고른 지역의 실제 장소를 하나씩 고른다.
// - 같은 명반·같은 지역이면 항상 같은 장소 (해시로 고름, specs/love-fortune-v2.md 3-1)
// - 현재 위치는 쓰지 않는다. 지역도 명반으로 정한다(pickLoveRegion).
// - 지도는 실제 지도 서비스가 아니라, 그 지역 장소 좌표 범위에 맞춘 그림 위의 핀이다.
// ============================================================

/**
 * 지역 비율(%). 사는 곳을 입력받지 않아 명반으로 지역을 하나 정한다(2026-11-30 결정: 지역을
 * 고르게 하지 않고 "어느 지역의 어디"를 정해서 보여 준다). 인구 비율에 맞춰 수도권이 가장 많이 나온다.
 * 통계청 2024 주민등록 인구 기준 반올림.
 */
export const LOVE_REGION_WEIGHT: Record<LovePlaceRegion, number> = {
  capital: 51,
  gyeongnam: 15,
  chungcheong: 11,
  jeolla: 10,
  gyeongbuk: 9,
  gangwon: 3,
  jeju: 1,
};

/** 지역 고르기 순서 */
export const LOVE_PLACE_REGIONS: readonly LovePlaceRegion[] = [
  "capital",
  "gangwon",
  "chungcheong",
  "gyeongbuk",
  "gyeongnam",
  "jeolla",
  "jeju",
];

/** FNV-1a 32비트. 브라우저·서버에서 같은 값이 나와야 해서 직접 계산한다 */
const hashOf = (text: string): number => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
};

/** 명반마다 지역 하나 (같은 명반이면 같은 지역) */
export const pickLoveRegion = (seed: string): LovePlaceRegion => {
  const total = Object.values(LOVE_REGION_WEIGHT).reduce((a, b) => a + b, 0);
  let point = hashOf(`${seed}|region`) % total;
  for (const region of LOVE_PLACE_REGIONS) {
    point -= LOVE_REGION_WEIGHT[region];
    if (point < 0) return region;
  }
  return "capital";
};

export interface PickedPlace {
  slot: LovePlaceSlot;
  place: LovePlace;
}

/**
 * @param seed 명반을 가리키는 고정 문자열 (생년월일·시·역법)
 */
export const pickLovePlaces = (
  slots: LovePlaceSlot[],
  region: LovePlaceRegion,
  seed: string
): PickedPlace[] => {
  const used = new Set<string>();
  return slots.flatMap((slot) => {
    const candidates = (LOVE_PLACES[region]?.[slot.type] ?? []).filter(
      (p) => !used.has(p.name)
    );
    if (candidates.length === 0) return [];
    const place =
      candidates[hashOf(`${seed}|${region}|${slot.type}`) % candidates.length];
    used.add(place.name);
    return [{ slot, place }];
  });
};

export const loveMapSeedOf = (input: {
  birthDate: string;
  birthTime?: string | null;
  calendarType?: string;
}): string =>
  `${input.birthDate}|${input.birthTime ?? ""}|${input.calendarType ?? "solar"}`;

export interface MapPin {
  x: number;
  y: number;
}

/** 핀끼리 이 거리(그림 비율)보다 가까우면 겹쳐 보여서 살짝 떼어 놓는다 */
const MIN_PIN_GAP = 0.14;
/** 장소가 한 동네에 몰려도 지도가 너무 확대되지 않게 하는 최소 범위 (도) */
const MIN_SPAN_DEG = 0.06;
const PAD = 0.18;

/**
 * 고른 장소들을 지도 그림 좌표(0~1)로 옮긴다. 고른 장소들의 좌표 범위에 맞춘다.
 * 지역 전체 범위에 맞추면 수도권에서 서울 장소 셋이 가운데 한 점에 겹쳤다(로컬 확인).
 * 경도는 위도에 맞춰 줄인다. 실제 지도가 아니라 상대 위치를 보여 주는 그림이다.
 */
export const projectPins = (places: LovePlace[]): MapPin[] => {
  if (places.length === 0) return [];
  const lats = places.map((p) => p.lat);
  const lngs = places.map((p) => p.lng);
  const [minLat, maxLat] = [Math.min(...lats), Math.max(...lats)];
  const [minLng, maxLng] = [Math.min(...lngs), Math.max(...lngs)];
  const midLat = ((minLat + maxLat) / 2) * (Math.PI / 180);
  const width = (maxLng - minLng) * Math.cos(midLat);
  const height = maxLat - minLat;
  const span = Math.max(width, height, MIN_SPAN_DEG);
  const pins = places.map((p) => {
    const x = ((p.lng - minLng) * Math.cos(midLat) + (span - width) / 2) / span;
    const y = (maxLat - p.lat + (span - height) / 2) / span;
    return { x: PAD + x * (1 - 2 * PAD), y: PAD + y * (1 - 2 * PAD) };
  });
  // 겹친 핀은 앞 핀에서 오른쪽 아래로 떼어 놓는다
  for (let i = 1; i < pins.length; i += 1) {
    for (let j = 0; j < i; j += 1) {
      const dx = pins[i].x - pins[j].x;
      const dy = pins[i].y - pins[j].y;
      if (Math.hypot(dx, dy) < MIN_PIN_GAP) {
        pins[i] = {
          x: Math.min(1 - PAD / 2, pins[j].x + MIN_PIN_GAP),
          y: Math.min(1 - PAD / 2, pins[j].y + MIN_PIN_GAP / 2),
        };
      }
    }
  }
  return pins;
};
