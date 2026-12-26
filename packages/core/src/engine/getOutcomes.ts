import type { StoredOutcome } from "src/types/internal/StoredOutcome";
import type { StoredEntry } from "src/types/StoredEntry";

/** How a message stands now, for each channel it was tried on. */
export const getOutcomes = (history: StoredEntry[], message: string) =>
  new Map<string, StoredOutcome>(
    history.flatMap((entry): [string, StoredOutcome][] => {
      if (entry.message !== message) {
        return [];
      }

      return [[entry.channel, entry.outcome]];
    }),
  );
