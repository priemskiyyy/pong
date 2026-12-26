import { announce } from "src/engine/settling/announce";
import { isGivenUp } from "src/engine/settling/isGivenUp";
import { lockWithFollowers } from "src/engine/settling/lockWithFollowers";
import { settle } from "src/engine/settling/settle";
import { writeChange } from "src/engine/settling/writeChange";
import type { Attempt } from "src/types/internal/Attempt";
import type { Engine } from "src/types/internal/Engine";
import type { Result } from "src/types/internal/Result";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoredEntry } from "src/types/StoredEntry";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** May this answer still change something? Whoever lost the lease is not asked any more, except if the message did leave: that is always good to know. */
const isWelcome = async (
  transaction: StoreTransaction,
  current: StoredDelivery,
  { lease }: Attempt,
  { status }: Result,
) => {
  const { lifecycle } = current;

  if (lifecycle.state === "sending" && lifecycle.lease.id === lease.id) {
    return true;
  }

  if (status !== "submitted") {
    return false;
  }

  if (lifecycle.state === "done") {
    return isGivenUp(transaction, current);
  }

  return lifecycle.state === "sending" || lifecycle.state === "doubtful";
};

/** Writes down what came of a request, in one short transaction. */
export const finish = async (
  engine: Engine,
  attempt: Attempt,
  result: Result,
) => {
  const { app, store, environment } = engine;
  const { delivery } = attempt;

  const entries = await store.transaction(
    async (transaction): Promise<StoredEntry[]> => {
      const [current] = await lockWithFollowers(transaction, [delivery]);

      if (
        current === undefined ||
        !(await isWelcome(transaction, current, attempt, result))
      ) {
        return [];
      }

      const now = environment.now();

      const change = settle(current, attempt, result, {
        remembers: app.channels.get(delivery.channel)?.remembers ?? null,
        now,
      });

      return writeChange(transaction, current, change, {
        ids: environment.ids,
        now,
      });
    },
  );

  announce(engine, delivery, entries);
};
