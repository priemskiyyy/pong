import type { MemoryDatabase } from "src/store/MemoryDatabase";
import type { MemoryTransaction } from "src/store/MemoryTransaction";

/** A transaction as an app has it: commits after `run`, and rolls back if it throws. */
export const runInDatabase = async (
  database: MemoryDatabase,
  run: (tx: MemoryTransaction) => Promise<void>,
) => {
  const transaction = database.open();

  try {
    await run(transaction);
    transaction.commit();
  } catch (error) {
    transaction.rollback();
    throw error;
  }
};
