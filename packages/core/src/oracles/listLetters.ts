import type { HistoryEvent } from "src/oracles/types/HistoryEvent";
import type { Letter } from "src/oracles/types/Letter";

/** Every message that was sent at least once, in the order of the first time. */
export const listLetters = (events: HistoryEvent[]) => {
  const letters = new Map<string, Letter>();

  for (const event of events) {
    if (event.type === "sent") {
      const { notification, person, id } = event.letter;
      const name = `${notification} ${person} ${id}`;

      letters.set(name, letters.get(name) ?? event.letter);
    }
  }

  return [...letters.values()];
};
