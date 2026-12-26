import { compareTexts } from "src/engine/compareTexts";

type Row = { person: string; id: string };

/** Whoever locks several rows does it in this order, and every store does, too: by person, and then by id. So nobody ever waits in a circle. */
export const compareRows = (one: Row, other: Row) => {
  if (one.person === other.person) {
    return compareTexts(one.id, other.id);
  }

  return compareTexts(one.person, other.person);
};
