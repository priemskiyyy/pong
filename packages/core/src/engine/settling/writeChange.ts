import { moveUp } from "src/engine/moveUp";
import { putOnTop } from "src/engine/settling/putOnTop";
import { recordOutcomes } from "src/engine/settling/recordOutcomes";
import { tellFollowers } from "src/engine/settling/tellFollowers";
import type { Change } from "src/types/internal/Change";
import type { Environment } from "src/types/internal/Environment";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** Writes down what became of a delivery, and tells those that wait for it. In one transaction, or a worker that dies in between would tell nobody. */
export const writeChange = async (
  transaction: StoreTransaction,
  { id, channel, waits }: StoredDelivery,
  { deliveries, outcomes }: Change,
  { ids, now }: { ids: Environment["ids"]; now: number },
) => {
  if (!deliveries.some((delivery) => delivery.id === id)) {
    await transaction.deliveries.remove(id);
  }

  for (const delivery of deliveries) {
    await transaction.deliveries.write(await putOnTop(transaction, delivery));
  }

  const entries = await recordOutcomes(transaction, outcomes, { channel, now });

  await tellFollowers(transaction, entries, { channel, ids, now });

  if (waits.for !== "line") {
    return entries;
  }

  const isStillInLine = deliveries.some(
    (delivery) =>
      delivery.waits.for === "line" && delivery.waits.line === waits.line,
  );

  if (!isStillInLine) {
    await moveUp(transaction, waits.line, now);
  }

  return entries;
};
