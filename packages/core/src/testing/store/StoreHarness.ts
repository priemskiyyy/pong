import type { Store } from "src/types/Store";

/**
 * What `testStore()` needs: an empty store, and a way to open a transaction of the app next to it.
 *
 * @example
 * ```ts
 * const create = async (): Promise<StoreHarness<Transaction>> => {
 *   const db = await createDatabase();
 *
 *   return { store: postgres(db), transaction: db.transaction, dispose: db.close };
 * };
 * ```
 */
export type StoreHarness<Transaction> = {
  store: Store<Transaction>;
  /** As the app does it: commits after `run`, and rolls back if it throws. */
  transaction: (run: (tx: Transaction) => Promise<void>) => Promise<void>;
  dispose: () => Promise<void>;
};
