import type { Query } from "src/types/internal/Query";

/** The database of the app, whatever talks to it. */
export type Connection<Transaction> = {
  /** Commits after `run`, and rolls back if it throws. */
  transaction: <Value>(run: (query: Query) => Promise<Value>) => Promise<Value>;
  /** Can whoever loses against another transaction start again? Not inside of one of the app: its locks stay, and so would the reason. */
  canRepeat: boolean;
  join: (transaction: Transaction) => Query;
};
