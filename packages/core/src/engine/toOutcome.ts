import type { StoredOutcome } from "src/types/internal/StoredOutcome";
import type { Outcome } from "src/types/Outcome";

/** With a date instead of milliseconds. */
export const toOutcome = (outcome: StoredOutcome): Outcome<string> => {
  if (outcome.status === "pending") {
    return { status: "pending", until: new Date(outcome.until) };
  }

  return outcome;
};
