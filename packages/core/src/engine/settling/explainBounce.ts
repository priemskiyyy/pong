import { isUnwanted } from "src/engine/settling/isUnwanted";
import type { Receipt } from "src/types/internal/Receipt";

/** Why it reached nobody. Only for what came back from every address. */
export const explainBounce = (receipts: Receipt[]) => {
  if (receipts.every(({ said }) => said === "address-gone")) {
    return "address-gone";
  }

  if (isUnwanted(receipts)) {
    return "unwanted";
  }

  return "refused";
};
