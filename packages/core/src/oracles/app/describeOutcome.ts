import type { Outcome } from "src/types/Outcome";

/** One word for each outcome, or two if it says why: "dropped: seen". */
export const describeOutcome = (outcome: Outcome<string> | undefined) => {
  if (outcome === undefined) {
    return "nothing";
  }

  if (outcome.status === "dropped") {
    return `${outcome.status}: ${outcome.by}`;
  }

  if ("reason" in outcome) {
    return `${outcome.status}: ${outcome.reason}`;
  }

  return outcome.status;
};
