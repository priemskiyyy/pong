import { getOutcomes } from "src/engine/getOutcomes";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** Nobody knew if it arrived, and nobody asks again. A late answer is still good to know. */
export const isGivenUp = async (
  transaction: StoreTransaction,
  { channel, messages }: StoredDelivery,
) => {
  const ids = messages.map(({ id }) => id);
  const history = await transaction.history.read(ids);

  return ids.every(
    (id) => getOutcomes(history, id).get(channel)?.status === "indeterminate",
  );
};
