import { dropAnswers } from "src/engine/batching/dropAnswers";
import { settleMember } from "src/engine/batching/settleMember";
import { getRequest } from "src/engine/getRequest";
import { announce } from "src/engine/settling/announce";
import { isGivenUp } from "src/engine/settling/isGivenUp";
import { lockWithFollowers } from "src/engine/settling/lockWithFollowers";
import { writeChange } from "src/engine/settling/writeChange";
import type { BatchLifecycle } from "src/types/internal/BatchLifecycle";
import type { BatchMember } from "src/types/internal/BatchMember";
import type { Engine } from "src/types/internal/Engine";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoredEntry } from "src/types/StoredEntry";
import type { StoreTransaction } from "src/types/StoreTransaction";

type Over = {
  id: string;
  /** `null` if nobody knows it any more. */
  lifecycle: Extract<BatchLifecycle, { state: "doubtful" | "answered" }> | null;
};

/** The batch decides, whoever has taken this member meanwhile. After it was given up, only a word that it did arrive counts. */
const isWelcome = async (
  transaction: StoreTransaction,
  current: StoredDelivery,
  { id, lifecycle: batch }: Over,
) => {
  const request = getRequest(current);

  if (request !== null) {
    return request.batch === id;
  }

  if (current.lifecycle.state !== "done" || batch?.state !== "answered") {
    return false;
  }

  const hasArrived = batch.answers.some(
    ({ delivery, result }) =>
      delivery === current.id && result.status === "submitted",
  );

  return hasArrived && isGivenUp(transaction, current);
};

/** Writes down what became of one member of a batch, in a short transaction of its own. */
export const finishMember = async (
  engine: Engine,
  { delivery, request }: Pick<BatchMember, "delivery" | "request">,
  over: Over,
  /** What happens in the same transaction after that. */
  close: (transaction: StoreTransaction) => Promise<void> = async () => {},
) => {
  const { store, environment } = engine;

  const entries = await store.transaction(
    async (transaction): Promise<StoredEntry[]> => {
      const [current] = await lockWithFollowers(transaction, [delivery]);

      // Somebody forgot them while the provider was asked.
      if (current === undefined) {
        await dropAnswers(transaction, over.id, [delivery.id]);
        await close(transaction);

        return [];
      }

      if (!(await isWelcome(transaction, current, over))) {
        await close(transaction);

        return [];
      }

      const now = environment.now();
      const change = settleMember(current, request, over.lifecycle, now);

      const entries = await writeChange(transaction, current, change, {
        ids: environment.ids,
        now,
      });

      await close(transaction);

      return entries;
    },
  );

  announce(engine, delivery, entries);
};
