import { waitBefore } from "src/races/app/waitBefore";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** How one server sees the database that it shares with the others: before every statement, somebody else can come first. */
export class ServerDatabase extends MemoryDatabase {
  constructor(shared: MemoryDatabase, step: (label: string) => Promise<void>) {
    super();

    this.transaction = async <Value>(
      run: (transaction: StoreTransaction) => Promise<Value>,
    ) =>
      shared.transaction(async (transaction) => {
        const value = await run(waitBefore(transaction, step));

        await step("commit");

        return value;
      });

    this.join = (transaction) => waitBefore(shared.join(transaction), step);
  }
}
