import type { Session } from "src/store/Session";
import type { StoreTransaction } from "src/types/StoreTransaction";

export const createBatches = ({
  batches,
  lock,
  check,
}: Session): StoreTransaction["batches"] => ({
  read: async (id) => {
    check();

    return batches.read(id);
  },
  write: async (batch) => {
    await lock(`batch ${batch.id}`);
    batches.write(batch.id, batch);
  },
  remove: async (id) => {
    await lock(`batch ${id}`);
    batches.remove(id);
  },
});
