import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** Locks deliveries, and with them those that wait for their channels. All at once, because they have to be told what becomes of it, and one after the other could end in a deadlock. Answers with the deliveries as they are now. */
export const lockWithFollowers = async (
  transaction: StoreTransaction,
  deliveries: StoredDelivery[],
) => {
  const ids = new Set(deliveries.map(({ id }) => id));
  const channels = new Set(deliveries.map(({ channel }) => channel));

  const found = await transaction.deliveries.withMessages(
    deliveries.flatMap(({ messages }) => messages.map(({ id }) => id)),
  );

  const followers = found.flatMap(({ id, unless }) => {
    if (unless === null || !channels.has(unless)) {
      return [];
    }

    return [id];
  });

  const locked = await transaction.deliveries.lock([
    ...new Set([...ids, ...followers]),
  ]);

  return locked.filter(({ id }) => ids.has(id));
};
