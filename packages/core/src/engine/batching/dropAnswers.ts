import { getBatchLock } from "src/engine/batching/getBatchLock";
import { assertUnreachable } from "src/engine/values/assertUnreachable";
import type { BatchAnswer } from "src/types/internal/BatchAnswer";
import type { BatchLifecycle } from "src/types/internal/BatchLifecycle";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** Deletes what a batch knows about somebody who was forgotten. Their place in it stays, because without them it is another request. */
export const dropAnswers = async (
  transaction: StoreTransaction,
  id: string,
  deliveries: string[],
) => {
  await transaction.lock(getBatchLock(id));

  const batch = await transaction.batches.read(id);

  const drop = (answers: BatchAnswer[]) =>
    answers.filter(({ delivery }) => !deliveries.includes(delivery));

  const getNext = (lifecycle: BatchLifecycle): BatchLifecycle => {
    if (lifecycle.state === "open" || lifecycle.state === "void") {
      return lifecycle;
    }

    if (lifecycle.state === "answered") {
      return { ...lifecycle, answers: drop(lifecycle.answers) };
    }

    if (lifecycle.state === "sending" || lifecycle.state === "doubtful") {
      const { sealed } = lifecycle;

      return {
        ...lifecycle,
        sealed: { ...sealed, answers: drop(sealed.answers) },
      };
    }

    return assertUnreachable(lifecycle);
  };

  if (batch !== null) {
    await transaction.batches.write({
      ...batch,
      lifecycle: getNext(batch.lifecycle),
    });
  }
};
