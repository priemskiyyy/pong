import { repeatBatch } from "src/engine/batching/repeatBatch";
import { deliverPrepared } from "src/engine/delivering/deliverPrepared";
import { handOver } from "src/engine/delivering/handOver";
import { prepare } from "src/engine/delivering/prepare";
import type { Engine } from "src/types/internal/Engine";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** The whole way of a delivery that somebody just took: ask, look again, hand over, write down. After a doubt, the same request goes out again, and that can be a whole batch. */
export const deliver = async (engine: Engine, taken: StoredDelivery) => {
  const { lifecycle } = taken;

  if (lifecycle.state === "claimed") {
    const prepared = await prepare(engine, taken);

    await deliverPrepared(engine, { taken, prepared });

    return;
  }

  if (lifecycle.state !== "sending") {
    return;
  }

  const { request } = lifecycle;

  if (request.batch !== null) {
    await repeatBatch(engine, taken, { id: request.batch, request });

    return;
  }

  await handOver(engine, taken);
};
