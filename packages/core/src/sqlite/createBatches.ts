import type { SqliteSession } from "src/sqlite/SqliteSession";
import type { StoredBatch } from "src/types/StoredBatch";
import type { StoreTransaction } from "src/types/StoreTransaction";

export const createBatches = ({
  find,
  write,
  remove,
  lock,
}: SqliteSession): StoreTransaction["batches"] => ({
  read: async (id) => {
    const [batch] = find<StoredBatch>(
      "select value from batch where id = $id",
      { id },
    );

    return batch ?? null;
  },
  write: async (batch) => {
    await lock(`batch ${batch.id}`);
    write("batch", batch.id, batch);
  },
  remove: async (id) => {
    await lock(`batch ${id}`);
    remove("batch", id);
  },
});
