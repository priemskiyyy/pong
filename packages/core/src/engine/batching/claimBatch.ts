import { getBatchLock } from "src/engine/batching/getBatchLock";
import { replaceRefusals } from "src/engine/batching/replaceRefusals";
import { getLease } from "src/engine/getLease";
import type { BatchAttempt } from "src/types/internal/BatchAttempt";
import type { Engine } from "src/types/internal/Engine";

type Claimed =
  /** Now it is ours. */
  | {
      status: "claimed";
      attempt: Pick<BatchAttempt, "sealed" | "lease" | "doubt">;
    }
  /** Somebody else has it, and tells every member. */
  | { status: "taken" }
  /** Its answers are there, and not everybody has heard. */
  | { status: "over" }
  /** Nobody knows the batch any more. */
  | { status: "unknown" };

/** Takes a batch that nobody knows about, for a limited time, to ask once more. */
export const claimBatch = async (
  { store, environment }: Engine,
  id: string,
): Promise<Claimed> =>
  store.transaction(async (transaction): Promise<Claimed> => {
    await transaction.lock(getBatchLock(id));

    const now = environment.now();
    const batch = await transaction.batches.read(id);

    if (batch === null) {
      return { status: "unknown" };
    }

    const { lifecycle } = batch;

    if (lifecycle.state === "answered") {
      return { status: "over" };
    }

    const isFree =
      (lifecycle.state === "doubtful" && lifecycle.due <= now) ||
      (lifecycle.state === "sending" && lifecycle.lease.until <= now);

    if (!isFree) {
      return { status: "taken" };
    }

    const attempt = {
      sealed: lifecycle.sealed,
      lease: getLease(environment, { now, work: "send" }),
      doubt: lifecycle.doubt ?? "crashed",
    };

    // From here on, the same batch may go out again, so a "no" from before does not count any more.
    await transaction.batches.write({
      id,
      changed: now,
      lifecycle: {
        state: "sending",
        ...attempt,
        sealed: replaceRefusals(attempt.sealed, []),
      },
    });

    return { status: "claimed", attempt };
  });
