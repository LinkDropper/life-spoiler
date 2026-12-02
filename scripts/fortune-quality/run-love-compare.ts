/**
 * 연애 운세 v2 vs 사실 해석 방식(실험) 비교 생성
 *   set -a && source .env.local && set +a
 *   pnpm exec ts-node -r tsconfig-paths/register -O '{"module":"commonjs","moduleResolution":"node"}' \
 *     --transpile-only scripts/fortune-quality/run-love-compare.ts <이름> <id:engine,...>
 * 결과: OS 임시 폴더 love-eval/<이름>/<id>-<engine>.json
 */
import { mkdirSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

import type { LoveGuest } from "@/libs/services/ai/love-fact-format";
import {
  generateLoveInterpretation,
  judgeLoveCoherence,
} from "@/libs/services/ai/love-interpreter";
import { generateZiweiChart } from "@/libs/zi-wei-dou-shu/core";

const CASES: Record<
  string,
  {
    birthDate: string;
    birthTime: string;
    gender: "male" | "female";
    status: LoveGuest["relationshipStatus"];
    age: number;
  }
> = {
  a: {
    birthDate: "2003-08-08",
    birthTime: "16:40",
    gender: "male",
    status: "solo",
    age: 23,
  },
  b: {
    birthDate: "1998-03-21",
    birthTime: "07:10",
    gender: "female",
    status: "solo",
    age: 28,
  },
  f: {
    birthDate: "1994-08-22",
    birthTime: "16:00",
    gender: "male",
    status: "solo",
    age: 32,
  },
};
const [, , name = "compare", list = "a:facts"] = process.argv;
const dir = join(tmpdir(), "love-eval", name);
mkdirSync(dir, { recursive: true });

const run = async (id: string, engine: "v2" | "facts" | "polish") => {
  const c = CASES[id];
  const chart = generateZiweiChart({
    name: id,
    birthDate: c.birthDate,
    birthTime: c.birthTime,
    gender: c.gender,
    calendarType: "solar",
  });
  const started = Date.now();
  const result = await generateLoveInterpretation(
    chart,
    {
      gender: c.gender,
      age: c.age,
      relationshipStatus: c.status,
      currentYear: 2026,
    },
    Date.now(),
    // polish: 사실 해석 방식 + 편집 단계
    engine === "polish" ? { engine: "facts", polish: true } : { engine }
  );
  const seconds = (Date.now() - started) / 1000;
  const coherenceDraft = result.polish
    ? await judgeLoveCoherence(
        result.polish.draft,
        result.sheet,
        result.map.places
      )
    : undefined;
  const coherence = await judgeLoveCoherence(
    result.sections,
    result.sheet,
    result.map.places
  );
  writeFileSync(
    join(dir, `${id}-${engine}.json`),
    JSON.stringify(
      { id, engine, case: c, seconds, coherenceDraft, coherence, result },
      null,
      2
    )
  );
  console.log(
    id,
    engine,
    "done",
    seconds,
    "coherence flags",
    coherence.length,
    "repeats left",
    Object.keys(result.repeats.remaining).length
  );
};

Promise.all(
  list.split(",").map((x) => {
    const [id, engine] = x.split(":");
    return run(id, engine as "v2" | "facts" | "polish");
  })
).catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
