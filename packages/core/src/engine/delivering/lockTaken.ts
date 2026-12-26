import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** What this worker took, as it is now. `null` if it is not its own any more: somebody forgot the person, stopped the messages, or took it over. Whoever wants to write something about it asks this first, in the same transaction. */
export const lockTaken = async (
  transaction: StoreTransaction,
  { id, lifecycle }: StoredDelivery,
) => {
  const [current] = await transaction.deliveries.lock([id]);

  if (
    current?.lifecycle.state !== "claimed" ||
    lifecycle.state !== "claimed" ||
    current.lifecycle.lease.id !== lifecycle.lease.id
  ) {
    return null;
  }

  return current;
};
