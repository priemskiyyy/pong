import type { Duration } from "src/types/Duration";
import type { StoreTransaction } from "src/types/StoreTransaction";

/**
 * Where messages wait. `Transaction` is what `tx` takes: the transaction of your own database.
 *
 * @example
 * ```ts
 * const store: Store<{ memory: true }> = memory();
 * ```
 */
export type Store<Transaction> = {
  "~pong": {
    type: "store";
    /** Commits everything that `run` did, or nothing if it throws. */
    transaction: <Value>(
      run: (transaction: StoreTransaction) => Promise<Value>,
    ) => Promise<Value>;
    /** Works inside a transaction that the app opened, and commits with it. */
    join: (transaction: Transaction) => StoreTransaction;
    /** How long it keeps what is over. Then a worker cleans it up. `null`: until the store itself is gone. */
    history: Duration | null;
  };
};
