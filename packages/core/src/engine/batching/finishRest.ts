import { finishBatch } from "src/engine/batching/finishBatch";
import { getBatchLock } from "src/engine/batching/getBatchLock";
import { getRequest } from "src/engine/getRequest";
import type { Engine } from "src/types/internal/Engine";

/** A batch is over, but whoever had to tell its members is dead. So whoever finds the first of them tells all that have not heard. */
export const finishRest = async (engine: Engine, id: string) => {
  const { store } = engine;

  const batch = await store.transaction(async (transaction) => {
    await transaction.lock(getBatchLock(id));

    return transaction.batches.read(id);
  });

  if (batch?.lifecycle.state !== "answered") {
    return;
  }

  const { lifecycle } = batch;

  const found = await store.transaction((transaction) =>
    transaction.deliveries.lock(
      lifecycle.answers.map(({ delivery }) => delivery),
    ),
  );

  const members = found.flatMap((delivery) => {
    const request = getRequest(delivery);

    if (request?.batch !== id) {
      return [];
    }

    return [{ delivery, request }];
  });

  await finishBatch(engine, { id, lifecycle, members });
};
