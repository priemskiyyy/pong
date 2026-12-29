import { describeDenial } from "src/engine/describeDenial";
import type { PongEvent } from "src/types/PongEvent";

/** What happened, in the words of `Outcome` and `Queued`. An id is left out, because it is another one in every run. */
export const describeEvent = (event: PongEvent) => {
  if (event.type === "threw") {
    return `threw ${event.error}`;
  }

  if (event.type !== "outcome") {
    return event.type;
  }

  const { outcome } = event;

  if (outcome.status === "dropped") {
    const words = `dropped by ${outcome.by}`;

    if ("decision" in outcome) {
      return `${words}: ${describeDenial(outcome.decision)}`;
    }

    return words;
  }

  if ("reason" in outcome) {
    return `${outcome.status}, ${outcome.reason}`;
  }

  return outcome.status;
};
