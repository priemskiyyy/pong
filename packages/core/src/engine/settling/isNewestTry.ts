import type { Receipt } from "src/types/internal/Receipt";
import type { StoredEntry } from "src/types/StoredEntry";

/** Is what the provider took under these ids still the newest try of a message? After a bounce, the app may have sent it once more by hand, and then a late word about the old one is no news. */
export const isNewestTry = (
  history: StoredEntry[],
  {
    message,
    channel,
    receipts,
  }: { message: string; channel: string; receipts: Receipt[] },
) => {
  const outcomes = history.flatMap((entry) => {
    if (entry.message !== message || entry.channel !== channel) {
      return [];
    }

    return [entry.outcome];
  });

  const taken = outcomes.map(
    (outcome) =>
      outcome.status === "submitted" &&
      receipts.some(({ id }) => id !== null && id === outcome.id),
  );

  return outcomes
    .slice(taken.lastIndexOf(true) + 1)
    .every(({ status }) => status !== "pending");
};
