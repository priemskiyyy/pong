import { failWhenStuck } from "src/testing/store/failWhenStuck";
import { Gate } from "src/testing/store/Gate";
import { registerBatches } from "src/testing/store/registerBatches";
import { registerCleaning } from "src/testing/store/registerCleaning";
import { registerCompetition } from "src/testing/store/registerCompetition";
import { registerDeliveries } from "src/testing/store/registerDeliveries";
import { registerHistory } from "src/testing/store/registerHistory";
import { registerLines } from "src/testing/store/registerLines";
import { registerMessages } from "src/testing/store/registerMessages";
import { registerPeople } from "src/testing/store/registerPeople";
import { registerQueue } from "src/testing/store/registerQueue";
import { registerTransactions } from "src/testing/store/registerTransactions";
import type { StoreHarness } from "src/testing/store/StoreHarness";
import type { Tested } from "src/testing/store/Tested";

/**
 * Checks everything that Pong expects from a store. It brings no test framework: hand it yours. Every test gets an empty store.
 *
 * @example
 * ```ts
 * testStore({ test, create: () => createHarness(connection) });
 * ```
 */
export const testStore = <Transaction>({
  test,
  create,
}: {
  test: (name: string, run: () => Promise<void>) => void;
  create: () => Promise<StoreHarness<Transaction>>;
}) => {
  const register = (name: string, run: (tested: Tested) => Promise<void>) => {
    test(name, async () => {
      const { store, transaction, dispose } = await create();
      const inside = store["~pong"];
      const gates: Gate[] = [];
      const running: Promise<unknown>[] = [];

      const follow = <Value>(transaction: Promise<Value>) => {
        running.push(transaction);

        return transaction;
      };

      try {
        await failWhenStuck(
          run({
            run: (use) => follow(inside.transaction(use)),
            join: (use) => follow(transaction((tx) => use(inside.join(tx)))),
            createGate: () => {
              const gate = new Gate();

              gates.push(gate);

              return gate;
            },
          }),
        );
      } finally {
        gates.forEach(({ open }) => open());
        await Promise.allSettled(running);
        await dispose();
      }
    });
  };

  registerTransactions(register);
  registerMessages(register);
  registerDeliveries(register);
  registerLines(register);
  registerQueue(register);
  registerPeople(register);
  registerHistory(register);
  registerBatches(register);
  registerCleaning(register);
  registerCompetition(register);
};
