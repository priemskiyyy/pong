import type { Receipt } from "src/types/internal/Receipt";

/** Do they want no more of it on this channel? Whoever complains about what arrived says so for all their addresses. If it never arrived, the provider only keeps an old complaint about that address, so one that may still work goes on. */
export const isUnwanted = (receipts: Receipt[]) => {
  if (receipts.some(({ said }) => said === "complained")) {
    return true;
  }

  return (
    receipts.some(({ said }) => said === "unwanted") &&
    receipts.every(({ said }) => said === "unwanted" || said === "address-gone")
  );
};
