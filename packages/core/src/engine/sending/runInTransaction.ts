import type { Engine } from "src/types/internal/Engine";
import type { StoreTransaction } from "src/types/StoreTransaction";
import { PongError } from "src/utils/PongError";

/** That of postgres.js is a function. */
const isTransaction = (tx: unknown): tx is object =>
  tx !== null && (typeof tx === "object" || typeof tx === "function");

/** In the transaction of the app, or in one of our own. */
export const runInTransaction = async <Value>(
  { store, turns }: Engine,
  tx: unknown,
  run: (transaction: StoreTransaction) => Promise<Value>,
) => {
  if (tx === "none") {
    return store.transaction(run);
  }

  if (isTransaction(tx)) {
    return turns.take(tx, () => run(store.join(tx)));
  }

  throw new PongError({
    code: "INVALID_CONFIGURATION",
    message: 'tx is missing. Pass your transaction, or "none" if there is none',
  });
};
