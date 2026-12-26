import type { StoreTransaction } from "src/types/StoreTransaction";

/** Whoever writes down what a person chose, and whoever forgets them, does it one after the other. Before every other lock. */
export const lockPerson = (transaction: StoreTransaction, person: string) =>
  transaction.lock(`person ${person}`);
