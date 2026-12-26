import { explainBounce } from "src/engine/settling/explainBounce";
import { getNamed } from "src/engine/settling/getNamed";
import { isBounce } from "src/engine/settling/isBounce";
import type { EndedOutcome } from "src/types/internal/EndedOutcome";
import type { Receipt } from "src/types/internal/Receipt";

/** What a provider told us later about each address, taken together. A complaint is about the message, whichever phone it came from. Apart from that, it arrived if it arrived anywhere, and it failed only if it failed everywhere. Until then, nobody knows more than that it was sent. */
export const judgeReceipts = (receipts: Receipt[]): EndedOutcome => {
  if (receipts.some(({ said }) => said === "complained")) {
    return { status: "failed", reason: "complained" };
  }

  const arrived = getNamed(receipts.filter(({ said }) => said === "delivered"));

  if (arrived !== null) {
    return { status: "delivered", id: arrived };
  }

  if (!receipts.every(({ said }) => isBounce(said))) {
    return { status: "submitted", id: getNamed(receipts) };
  }

  return { status: "failed", reason: explainBounce(receipts) };
};
