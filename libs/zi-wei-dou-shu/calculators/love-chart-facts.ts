import {
  BRIGHTNESS_NATURE,
  isDim,
  MAIN_STAR_NATURE,
  MINOR_STAR_NATURE,
  SIHUA_NATURE,
} from "../constants/lifetime-facts/love-star-nature";
import { SIHUA_TABLE } from "../constants/sihua-table";
import type { Palace, StarInfo, StemIndex, ZiweiChart } from "../types";

import { calculateTianyao, calculateXianchi } from "./love-fortune-facts";

// ============================================================
// 연애 운세 명반 사실 재료 (실험: 사실 해석 방식).
// 엔진은 "명반에 무엇이 있는지와 그 뜻"만 넘기고, 성격·싸움·처방은 LLM이 사실을
// 엮어 해석한다. 사실마다 번호를 붙여 결과의 근거 칸에서 어느 사실을 썼는지 밝히게 한다.
// ============================================================

export type ChartFactGroup =
  | "self"
  | "partner"
  | "inner"
  | "peach"
  | "conflict"
  | "flying";

export interface ChartFact {
  id: string;
  group: ChartFactGroup;
  /** 별·궁 이름이 들어간 근거 문장 (프롬프트와 결과 화면용) */
  text: string;
}

/** 궁이 연애에서 뜻하는 자리 */
export const PALACE_ROLE: Record<string, string> = {
  명궁: "내 자리(타고난 나)",
  형제궁: "형제·가까운 동료 자리",
  부처궁: "연인 자리(어떤 사람과 어떻게 사귀나)",
  자녀궁: "설렘·스킨십 자리",
  재백궁: "돈·생활 자리",
  질액궁: "몸 자리",
  천이궁: "바깥 자리(밖에서 보이는 나)",
  교우궁: "친구·모임 자리",
  관록궁: "연인 자리의 맞은편(관계에 들이치는 일·바깥 사정)",
  전택궁: "집 자리",
  복덕궁: "마음 자리(속마음·즐거움)",
  부모궁: "윗사람 자리",
};

const SHA = new Set(["양인", "타라", "화성", "영성", "지공", "지겁"]);

const mod12 = (n: number): number => ((n % 12) + 12) % 12;

const palaceByName = (chart: ZiweiChart, name: string): Palace | undefined =>
  chart.palaces.find((p) => p.name === name);

const palaceByBranch = (
  chart: ZiweiChart,
  branch: number
): Palace | undefined => chart.palaces.find((p) => p.branch === mod12(branch));

const sihuaText = (star: StarInfo): string =>
  star.sihua ? `, 타고난 ${SIHUA_NATURE[star.sihua]}` : "";

const mainStarText = (star: StarInfo, borrowed = false): string => {
  const n = MAIN_STAR_NATURE[star.name];
  if (!n) return star.name;
  const dim = isDim(star.brightness);
  return (
    [
      `${star.name}(${n.alias}, ${BRIGHTNESS_NATURE[star.brightness]}${borrowed ? ", 맞은편에서 빌려 와 힘이 약함" : ""})`,
      `성질: ${n.nature}`,
      ...(dim || star.sihua === "화기" ? [`그림자: ${n.shadow}`] : []),
    ].join(" / ") + sihuaText(star)
  );
};

const minorStarText = (
  star: StarInfo,
  palaceName: string
): string | undefined => {
  const n = MINOR_STAR_NATURE[star.name];
  if (!n) return undefined;
  const showShadow =
    !!n.shadow && (SHA.has(star.name) || palaceName === "부처궁");
  return (
    [
      `${star.name}(${n.alias})`,
      `성질: ${n.nature}`,
      ...(showShadow ? [`그림자: ${n.shadow}`] : []),
    ].join(" / ") + sihuaText(star)
  );
};

/** 사화 천간이 떨어지는 본명 궁 */
const landingOf = (
  chart: ZiweiChart,
  stem: StemIndex
): Record<"화록" | "화권" | "화과" | "화기", Palace | undefined> => {
  const row = SIHUA_TABLE[stem];
  const find = (star: string) =>
    chart.palaces.find((p) =>
      [...p.mainStars, ...p.minorStars].some((s) => s.name === star)
    );
  return {
    화록: find(row.hualu),
    화권: find(row.huaquan),
    화과: find(row.huake),
    화기: find(row.huaji),
  };
};

/** 궁에서 날린 사화(궁간 사화)의 뜻. 연애에 걸리는 자리만 */
const FLY_MEANING: Record<string, Record<string, string>> = {
  "명궁>부처궁": {
    화록: "내가 연인에게 아낌없이 마음과 돈을 씀",
    화기: "내가 연인에게 마음을 걸고 놓지 못함",
  },
  "부처궁>명궁": {
    화록: "연인이 나를 아끼고 챙겨 줌",
    화기: "연인 때문에 마음이 걸리고, 상대가 나를 붙잡으려 함",
  },
  "부처궁>부처궁": {
    화록: "인연이 쉽게 붙었다 쉽게 흩어짐",
    화기: "연인 자리 스스로 어긋나 만났다 헤어지기를 되풀이하기 쉬움",
  },
  "명궁>명궁": {
    화록: "스스로 즐거움을 찾아 혼자서도 잘 지냄",
    화기: "혼자 마음을 끙끙 앓음",
  },
  "부처궁>관록궁": {
    화기: "연인 관계가 일·바깥 사정에 휘둘림",
  },
  "명궁>복덕궁": {
    화기: "속마음이 쉽게 불안해짐",
  },
  "부처궁>복덕궁": {
    화록: "연애가 내 마음을 즐겁게 채움",
    화기: "연애 때문에 속을 끓임",
  },
};

export interface LoveChartFacts {
  facts: ChartFact[];
}

export const buildLoveChartFacts = (chart: ZiweiChart): LoveChartFacts => {
  const facts: ChartFact[] = [];
  const add = (group: ChartFactGroup, text: string) =>
    facts.push({ id: `F${facts.length + 1}`, group, text });

  const palaceFacts = (name: string, group: ChartFactGroup) => {
    const palace = palaceByName(chart, name);
    if (!palace) return;
    const where = `[${PALACE_ROLE[name]}]`;
    if (palace.mainStars.length === 0) {
      const borrowed = palace.borrowedMainStars ?? [];
      add(
        group,
        `${where} 주성이 비어 있음${borrowed.length ? ` → 맞은편 별을 빌려 씀` : ""}: 이 자리의 일이 뚜렷하지 않고 주변 영향을 많이 받음`
      );
      borrowed.forEach((s) => add(group, `${where} ${mainStarText(s, true)}`));
    } else {
      palace.mainStars.forEach((s) =>
        add(group, `${where} ${mainStarText(s)}`)
      );
    }
    palace.minorStars.forEach((s) => {
      // 홍란·천희는 아래 도화 자리에서 따로 넘긴다
      if (s.name === "홍란" || s.name === "천희") return;
      const text = minorStarText(s, name);
      if (text) add(SHA.has(s.name) ? "conflict" : group, `${where} ${text}`);
    });
  };

  palaceFacts("명궁", "self");
  palaceFacts("부처궁", "partner");
  palaceFacts("관록궁", "partner");
  palaceFacts("복덕궁", "inner");
  palaceFacts("천이궁", "self");
  palaceFacts("자녀궁", "peach");

  // 도화 네 별의 자리 (홍란·천희는 명반 보조성, 천요·함지는 따로 계산)
  const peach: Record<string, number> = {
    천요: calculateTianyao(chart.lunarDate.month),
    함지: calculateXianchi(chart.lunarDate.yearBranch),
  };
  for (const p of chart.palaces) {
    for (const s of p.minorStars) {
      if (s.name === "홍란" || s.name === "천희") peach[s.name] = p.branch;
    }
  }
  for (const [star, branch] of Object.entries(peach)) {
    const palace = palaceByBranch(chart, branch);
    const n = MINOR_STAR_NATURE[star];
    if (!palace || !n) continue;
    add(
      "peach",
      `[${PALACE_ROLE[palace.name]}] ${star}(${n.alias}) / 성질: ${n.nature}${n.shadow ? ` / 그림자: ${n.shadow}` : ""} → 이 자리의 일로 인연·설렘이 옴`
    );
  }

  // 궁간 사화: 명궁·부처궁 천간이 날린 화록·화기
  for (const from of ["명궁", "부처궁"]) {
    const source = palaceByName(chart, from);
    if (!source) continue;
    const landing = landingOf(chart, source.stem);
    for (const kind of ["화록", "화기"] as const) {
      const target = landing[kind];
      const meaning = target
        ? FLY_MEANING[`${from}>${target.name}`]?.[kind]
        : undefined;
      if (!target || !meaning) continue;
      add(
        kind === "화기" ? "conflict" : "flying",
        `[${PALACE_ROLE[from]} → ${PALACE_ROLE[target.name]}] ${from} 천간의 ${kind}가 ${target.name}에 떨어짐: ${meaning}`
      );
    }
  }

  return { facts };
};
