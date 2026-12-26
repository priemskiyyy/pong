import { isRefusal } from "src/engine/batching/isRefusal";
import type { BatchAnswer } from "src/types/internal/BatchAnswer";
import type { Result } from "src/types/internal/Result";
import type { SealedBatch } from "src/types/internal/SealedBatch";

/** Keeps what the provider has, because its next answer can be lost. That counts more than a "no" from another time. */
export const addAnswers = (
  sealed: SealedBatch,
  results: Result[],
): SealedBatch => {
  const known = new Map(sealed.answers.map((one) => [one.delivery, one]));

  const answers = sealed.members.flatMap((delivery, index): BatchAnswer[] => {
    const before = known.get(delivery);
    const result = results[index];

    if (before !== undefined && !isRefusal(before)) {
      return [before];
    }

    if (result?.status === "submitted") {
      return [{ delivery, result }];
    }

    if (before === undefined) {
      return [];
    }

    return [before];
  });

  return { ...sealed, answers };
};
