import { listForgets } from "src/races/laws/listForgets";
import type { Snapshot } from "src/races/types/Snapshot";

/** One that was cancelled and sent again is another message with the same content, and has a second life. Once Bob was forgotten, nobody knows how many there were. */
export const countLives = (snapshot: Snapshot, id: string) => {
  if (listForgets(snapshot).length > 0) {
    return Infinity;
  }

  return snapshot.outcomes.reduce((most, one) => {
    if (one.id !== id) {
      return most;
    }

    return Math.max(most, one.life);
  }, 0);
};
