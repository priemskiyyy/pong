import { isBounce } from "src/engine/settling/isBounce";
import { isComplaint } from "src/engine/settling/isComplaint";
import type { Confirmation } from "src/types/Confirmation";
import type { Receipt } from "src/types/internal/Receipt";

/** Whatever comes after these is more than what is known. */
const LITTLE = new Set<Receipt["said"]>([null, "nothing", "delivered"]);

/** What counts now. Some providers say "delivered" after a bounce, and the bounce is what counts. With a complaint, in any order, it did not arrive, and they want no more of it. */
const choose = (
  said: Receipt["said"],
  confirmation: Confirmation | null,
): Receipt["said"] => {
  if (confirmation === null) {
    return said ?? "nothing";
  }

  const { status } = confirmation;

  if (isBounce(said) && isComplaint(status)) {
    return "unwanted";
  }

  if (isComplaint(said) && isBounce(status)) {
    return "unwanted";
  }

  if (isBounce(status) || LITTLE.has(said)) {
    return status;
  }

  return said;
};

/** Writes down what a provider said about the address with this id. `null`: it will never say more. */
export const hearReceipt = (
  receipts: Receipt[],
  id: string,
  confirmation: Confirmation | null,
): Receipt[] =>
  receipts.map((receipt) => {
    if (receipt.id !== id) {
      return receipt;
    }

    return { ...receipt, said: choose(receipt.said, confirmation) };
  });
