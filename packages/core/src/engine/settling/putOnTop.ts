import { getLeaveLock } from "src/engine/getLeaveLock";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** What comes into an inbox comes on top. Otherwise it could land below something that this person has seen, because the clocks of two servers are never the same, and "all read" would mean it as well. */
export const putOnTop = async (
  transaction: StoreTransaction,
  delivery: StoredDelivery,
): Promise<StoredDelivery> => {
  const { person, copy, lifecycle } = delivery;

  if (copy === null || lifecycle.state !== "done" || lifecycle.left === null) {
    return delivery;
  }

  // One after the other, or two at the same moment would both be the newest.
  await transaction.lock(getLeaveLock(delivery));

  const { items } = await transaction.deliveries.inbox({
    person,
    before: null,
    max: 1,
  });

  const newest = items[0]?.delivery;

  if (
    newest === undefined ||
    newest.id === delivery.id ||
    newest.lifecycle.state !== "done" ||
    newest.lifecycle.left === null
  ) {
    return delivery;
  }

  const left = Math.max(lifecycle.left, newest.lifecycle.left + 1);

  return { ...delivery, lifecycle: { ...lifecycle, left } };
};
