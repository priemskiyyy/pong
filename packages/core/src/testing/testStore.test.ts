import { MemoryDatabase } from "src/store/MemoryDatabase";
import { runInDatabase } from "src/testing/runInDatabase";
import { testStore } from "src/testing/testStore";
import type { StoreTransaction } from "src/types/StoreTransaction";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

/** The checks of the contract, by name, for a store with a mistake. */
const collect = (
  spoil: (transaction: StoreTransaction) => StoreTransaction,
) => {
  const checks = new Map<string, () => Promise<void>>();
  const disposed = vi.fn(async () => {});
  const ended = vi.fn();

  testStore({
    test: (name, run) => {
      checks.set(name, run);
    },
    create: async () => {
      const database = new MemoryDatabase();

      return {
        store: {
          "~pong": {
            type: "store",
            transaction: (run) =>
              database
                .transaction((transaction) => run(spoil(transaction)))
                .finally(ended),
            join: database.join,
            history: null,
          },
        },
        transaction: (run) => runInDatabase(database, run),
        dispose: disposed,
      };
    },
  });

  return { checks, disposed, ended };
};

test("a store that waits where it must not: the check fails by itself, says so, and leaves nothing open", async () => {
  const { checks, disposed, ended } = collect((transaction) => ({
    ...transaction,
    deliveries: {
      ...transaction.deliveries,
      due: async (which) => {
        await transaction.lock("everybody");

        return transaction.deliveries.due(which);
      },
    },
  }));

  const running = checks.get("two workers never take the same")?.();
  const failing = expect(running).rejects.toThrow("still waits");

  await vi.advanceTimersByTimeAsync(4000);
  await failing;

  expect(ended).toHaveBeenCalledTimes(7);
  expect(disposed).toHaveBeenCalledOnce();
});
