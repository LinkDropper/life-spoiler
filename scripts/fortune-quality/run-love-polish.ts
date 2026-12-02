/**
 * 연애 운세 편집 단계 측정: 이미 생성한 결과에 편집 단계만 돌려 전후를 비교한다
 * (생성을 다시 하면 초안이 바뀌어 편집 효과만 따로 볼 수 없다).
 *   set -a && source .env.local && set +a
 *   pnpm exec ts-node -r tsconfig-paths/register -O '{"module":"commonjs","moduleResolution":"node"}' \
 *     --transpile-only scripts/fortune-quality/run-love-polish.ts <원본 이름> <새 이름> <id,...>
 * 입력: OS 임시 폴더 love-eval/<원본 이름>/<id>-facts.json (run-love-compare.ts 결과)
 * 결과: love-eval/<새 이름>/<id>-polish.json
 */
import { mkdirSync, readFileSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

import {
  judgeLoveCoherence,
  loveValidatorFor,
} from "@/libs/services/ai/love-interpreter";
import type { LoveInterpretation } from "@/libs/services/ai/love-interpreter";
import { polishLoveSections } from "@/libs/services/ai/love-polish";

const [, , source = "facts-3", name = "polish-1", list = "a,b,f"] =
  process.argv;
const root = join(tmpdir(), "love-eval");
mkdirSync(join(root, name), { recursive: true });

const run = async (id: string) => {
  const saved = JSON.parse(
    readFileSync(join(root, source, `${id}-facts.json`), "utf8")
  ) as { result: LoveInterpretation; coherence?: unknown };
  const input = saved.result;
  const started = Date.now();
  const { sections, edits, picked } = await polishLoveSections(input.sections, {
    ...loveValidatorFor(),
    skipKeys: ["basis"],
  });
  const seconds = (Date.now() - started) / 1000;
  const coherence = await judgeLoveCoherence(
    sections,
    input.sheet,
    input.map.places
  );
  writeFileSync(
    join(root, name, `${id}-polish.json`),
    JSON.stringify(
      {
        ...saved,
        result: {
          ...input,
          sections,
          polish: { draft: input.sections, edits, picked },
        },
        coherenceDraft: saved.coherence,
        coherence,
        seconds,
      },
      null,
      2
    )
  );
  const applied = edits.filter((e) => e.applied).length;
  console.log(
    `${id}: 편집 ${applied}/${edits.length} 적용, 고른 판본 ${JSON.stringify(picked)}, 맥락 지적 ${coherence.length}, ${seconds.toFixed(1)}초`
  );
};

Promise.all(list.split(",").map(run)).catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
