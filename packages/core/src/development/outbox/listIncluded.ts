import type { Rows } from "src/development/types/Rows";
import type { StoredOutcome } from "src/types/internal/StoredOutcome";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** The messages that were in what was sent, and not those that were stopped before. */
export const listIncluded = (
  { entries }: Rows,
  { channel, messages }: StoredDelivery,
  isStopped: (outcome: StoredOutcome) => boolean,
) =>
  messages.flatMap(({ id }) => {
    const entry = entries.get(id)?.get(channel);

    if (entry === undefined || isStopped(entry.outcome)) {
      return [];
    }

    return [id];
  });
