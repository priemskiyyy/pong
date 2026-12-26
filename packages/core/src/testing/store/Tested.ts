import type { Gate } from "src/testing/store/Gate";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** What a test of the contract works with. Which transaction the app has is of no interest here. */
export type Tested = {
  /** A transaction of Pong. */
  run: <Value>(
    run: (transaction: StoreTransaction) => Promise<Value>,
  ) => Promise<Value>;
  /** A transaction of the app that Pong joins. */
  join: (
    run: (transaction: StoreTransaction) => Promise<void>,
  ) => Promise<void>;
  /** One that opens at the latest when the test is over, so that a test that failed keeps nobody waiting. */
  createGate: () => Gate;
};
