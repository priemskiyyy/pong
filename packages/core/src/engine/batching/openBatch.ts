import { getBatchLock } from "src/engine/batching/getBatchLock";
import type { Engine } from "src/types/internal/Engine";

/** Before the first member joins. Whoever finds a member later has to know if its batch went out, and nothing there would say too little. */
export const openBatch = async ({ store, environment }: Engine) => {
  const id = environment.ids.create();

  await store.transaction(async (transaction) => {
    await transaction.lock(getBatchLock(id));
    await transaction.batches.write({
      id,
      changed: environment.now(),
      lifecycle: { state: "open" },
    });
  });

  return id;
};
