import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** Takes messages out of a delivery that has certainly not left. Nothing stays behind of one that is empty. */
export const leaveDelivery = async (
  transaction: StoreTransaction,
  delivery: StoredDelivery,
  leaving: Set<string>,
) => {
  const messages = delivery.messages.filter(({ id }) => !leaving.has(id));

  if (messages.length === 0) {
    await transaction.deliveries.remove(delivery.id);

    return;
  }

  await transaction.deliveries.write({ ...delivery, messages });
};
