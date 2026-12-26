import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** Locks every delivery that one of these messages is in. While this waits for a worker, the worker can put a message into a new delivery, so it looks again until nothing is new. */
export const lockTogether = async (
  transaction: StoreTransaction,
  messages: string[],
  isWanted: (delivery: StoredDelivery) => boolean = () => true,
): Promise<StoredDelivery[]> => {
  const wanted = new Set(messages);
  const locked = new Map<string, StoredDelivery>();

  for (;;) {
    const found = await transaction.deliveries.withMessages(messages);

    const missing = found.flatMap((delivery) => {
      if (locked.has(delivery.id) || !isWanted(delivery)) {
        return [];
      }

      return [delivery.id];
    });

    if (missing.length === 0) {
      return [...locked.values()].filter((delivery) =>
        delivery.messages.some(({ id }) => wanted.has(id)),
      );
    }

    for (const delivery of await transaction.deliveries.lock(missing)) {
      locked.set(delivery.id, delivery);
    }
  }
};
