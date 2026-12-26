import type { StoredOutcome } from "src/types/internal/StoredOutcome";

/** Did a channel certainly not reach them, for a reason that is not the message itself? Then the one that waits for it goes. */
export const hasFailed = (outcome: StoredOutcome) => {
  if (outcome.status === "failed") {
    return outcome.reason !== "complained";
  }

  if (outcome.status === "skipped") {
    return outcome.reason === "no-address";
  }

  return (
    outcome.status === "dropped" &&
    (outcome.by === "preferences" || outcome.by === "consent")
  );
};
