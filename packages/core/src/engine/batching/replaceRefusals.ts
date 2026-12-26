import { isRefusal } from "src/engine/batching/isRefusal";
import type { BatchAnswer } from "src/types/internal/BatchAnswer";
import type { Result } from "src/types/internal/Result";
import type { SealedBatch } from "src/types/internal/SealedBatch";

/** Only the last "no" counts, and only until the same batch goes out again. */
export const replaceRefusals = (
  sealed: SealedBatch,
  results: Result[],
): SealedBatch => {
  const kept = sealed.answers.filter((one) => !isRefusal(one));
  const known = new Set(kept.map(({ delivery }) => delivery));

  const refusals = sealed.members.flatMap((delivery, index): BatchAnswer[] => {
    const result = results[index];

    if (known.has(delivery) || result?.status !== "rejected") {
      return [];
    }

    return [{ delivery, result }];
  });

  return { ...sealed, answers: [...kept, ...refusals] };
};
