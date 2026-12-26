import { addAnswers } from "src/engine/batching/addAnswers";
import { getBatchLock } from "src/engine/batching/getBatchLock";
import { judgeBatch } from "src/engine/batching/judgeBatch";
import type { BatchAttempt } from "src/types/internal/BatchAttempt";
import type { BatchLifecycle } from "src/types/internal/BatchLifecycle";
import type { Engine } from "src/types/internal/Engine";
import type { Result } from "src/types/internal/Result";

type Over = Extract<BatchLifecycle, { state: "doubtful" | "answered" }>;

/** Writes down what a provider said about a whole batch, before anybody changes one of its members. Whoever dies after that leaves the answers behind. `null`: somebody else decides. */
export const writeResults = async (
  { store, environment }: Engine,
  { id, sealed, lease }: BatchAttempt,
  results: Result[],
  remembers: number | null,
): Promise<Over | null> =>
  store.transaction(async (transaction) => {
    await transaction.lock(getBatchLock(id));

    const now = environment.now();
    const batch = await transaction.batches.read(id);
    const lifecycle = batch?.lifecycle ?? null;

    const isMine =
      lifecycle?.state === "sending" && lifecycle.lease.id === lease.id;

    if (isMine) {
      const judged = judgeBatch(lifecycle, results, { remembers, now });

      await transaction.batches.write({ id, changed: now, lifecycle: judged });

      return judged;
    }

    // Whoever lost the lease is not asked any more, except about what did arrive.
    const { answers: late } = addAnswers({ ...sealed, answers: [] }, results);

    if (lifecycle === null) {
      return { state: "answered", answers: late };
    }

    if (lifecycle.state === "answered") {
      const known = new Set(late.map(({ delivery }) => delivery));

      return {
        state: "answered",
        answers: [
          ...late,
          ...lifecycle.answers.filter(({ delivery }) => !known.has(delivery)),
        ],
      };
    }

    if (lifecycle.state !== "sending" && lifecycle.state !== "doubtful") {
      return null;
    }

    const learned = addAnswers(lifecycle.sealed, results);

    // Somebody else may be asking right now, and needs every member for that.
    if (learned.answers.length < learned.members.length) {
      await transaction.batches.write({
        id,
        changed: now,
        lifecycle: { ...lifecycle, sealed: learned },
      });

      return null;
    }

    const answered: Over = { state: "answered", answers: learned.answers };

    await transaction.batches.write({ id, changed: now, lifecycle: answered });

    return answered;
  });
