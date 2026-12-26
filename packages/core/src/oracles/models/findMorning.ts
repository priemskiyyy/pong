import type { PersonName } from "src/oracles/types/PersonName";

const HOUR = 60;
const DAY = 24 * HOUR;

/** Noon in London, where a history starts, is nine in the evening in Tokyo. No clock changes in these weeks. */
const HOUR_AT_START: { [Name in PersonName]: number } = { bob: 12, ann: 21 };

/** The first minute from here on that is not between ten in the evening and eight in the morning, where this person lives. */
export const findMorning = (person: PersonName, time: number) => {
  const clock = (HOUR_AT_START[person] * HOUR + time) % DAY;

  if (clock >= 22 * HOUR) {
    return time + DAY - clock + 8 * HOUR;
  }

  if (clock < 8 * HOUR) {
    return time + 8 * HOUR - clock;
  }

  return time;
};
