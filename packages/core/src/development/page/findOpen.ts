import type { Outbox } from "src/development/types/Outbox";

/** The letter that somebody opened, or the newest. */
export const findOpen = (sent: Outbox["sent"], open: string | null) => {
  const letters = sent.filter(({ letter }) => letter !== null);

  return letters.find(({ id }) => id === open) ?? letters[0] ?? null;
};
