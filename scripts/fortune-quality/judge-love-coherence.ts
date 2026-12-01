/**
 * 저장된 연애 운세 평가 결과의 맥락 판정 (다시 만들지 않고 판정만 한다)
 *
 * 실행 (저장소 루트, .env.local의 OpenAI 키):
 *   set -a && source .env.local && set +a
 *   pnpm exec ts-node -r tsconfig-paths/register \
 *     -O '{"module":"commonjs","moduleResolution":"node"}' --transpile-only \
 *     scripts/fortune-quality/judge-love-coherence.ts <평가 이름> [반복 수, 기본 2] [판정 모델, 기본 gpt-5.4]
 *
 * run-love-eval.ts가 OS 임시 폴더 love-eval/<이름>/ 에 남긴 사례 JSON을 읽는다.
 * 판정은 흔들리므로 반복해 평균을 낸다. 결과는 같은 폴더의 coherence.json.
 */

import { readdirSync, readFileSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

import { judgeLoveCoherence } from "@/libs/services/ai/love-interpreter";
import type {
  CoherenceFlag,
  LoveInterpretation,
} from "@/libs/services/ai/love-interpreter";

const [, , variant = "run", repeatArg = "2", judgeModel = "gpt-5.4"] =
  process.argv;
const DIR = join(tmpdir(), "love-eval", variant);
const REPEAT = Number(repeatArg);

const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  if (!String(input).startsWith("https://api.openai.com/") || !init?.body) {
    return realFetch(input, init);
  }
  const body = JSON.parse(String(init.body)) as Record<string, unknown>;
  return realFetch(input, {
    ...init,
    body: JSON.stringify({
      ...body,
      model: judgeModel,
      reasoning_effort: undefined,
    }),
  });
}) as typeof fetch;

const main = async () => {
  const files = readdirSync(DIR).filter((f) => /^[a-z]\.json$/.test(f));
  const rows: {
    id: string;
    byType: Record<string, number>;
    flags: CoherenceFlag[][];
  }[] = [];
  for (const file of files) {
    const { result } = JSON.parse(readFileSync(join(DIR, file), "utf8")) as {
      result: LoveInterpretation;
    };
    const runs: CoherenceFlag[][] = [];
    for (let i = 0; i < REPEAT; i += 1) {
      runs.push(
        await judgeLoveCoherence(
          result.sections,
          result.sheet,
          result.map?.places
        )
      );
    }
    const byType: Record<string, number> = {};
    for (const flag of runs.flat()) {
      byType[flag.type] = (byType[flag.type] ?? 0) + 1 / REPEAT;
    }
    rows.push({ id: file[0], byType, flags: runs });
    console.log(file[0], JSON.stringify(byType));
  }
  const total: Record<string, number> = {};
  for (const r of rows) {
    for (const [k, v] of Object.entries(r.byType))
      total[k] = (total[k] ?? 0) + v;
  }
  const perCase = Object.fromEntries(
    Object.entries(total).map(([k, v]) => [k, +(v / rows.length).toFixed(2)])
  );
  const all = +(
    Object.values(total).reduce((a, b) => a + b, 0) / rows.length
  ).toFixed(2);
  writeFileSync(
    join(DIR, "coherence.json"),
    JSON.stringify({ judgeModel, repeat: REPEAT, perCase, all, rows }, null, 2)
  );
  console.log("COHERENCE", JSON.stringify({ variant, perCase, all }));
};

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
