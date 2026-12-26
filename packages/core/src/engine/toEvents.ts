import { readPersonKey } from "src/engine/values/readPersonKey";
import type { EndedOutcome } from "src/types/internal/EndedOutcome";
import type { Kind } from "src/types/Kind";
import type { PongEvent } from "src/types/PongEvent";
import type { StoredEntry } from "src/types/StoredEntry";

const isEnded = (outcome: StoredEntry["outcome"]): outcome is EndedOutcome =>
  outcome.status !== "pending";

/** One event for each outcome that is final. That something waits is no event. */
export const toEvents = (
  {
    notification,
    person,
  }: { notification: { name: string; kind: Kind }; person: string },
  entries: StoredEntry[],
): PongEvent[] =>
  entries.flatMap(({ at, channel, outcome }) => {
    if (!isEnded(outcome)) {
      return [];
    }

    return [
      {
        type: "outcome",
        at: new Date(at),
        notification,
        to: readPersonKey(person),
        channel,
        outcome,
      },
    ];
  });
