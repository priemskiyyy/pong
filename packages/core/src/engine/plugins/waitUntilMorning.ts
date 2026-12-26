import { findNextTime } from "src/engine/time/findNextTime";
import { getLocalTime } from "src/engine/time/getLocalTime";
import { readClock } from "src/engine/time/readClock";
import type { Decision } from "src/types/Decision";
import type { Hours } from "src/types/Hours";

/** Is it between these hours? They may go over midnight. */
const isBetween = (time: number, from: number, until: number) => {
  if (from <= until) {
    return time >= from && time < until;
  }

  return time >= from || time < until;
};

export const waitUntilMorning = (
  hours: Hours,
  { now, zone }: { now: number; zone: string },
): Decision => {
  const from = readClock(hours.from);
  const until = readClock(hours.until);

  if (!isBetween(getLocalTime(now, zone), from, until)) {
    return { status: "go" };
  }

  return {
    status: "wait",
    until: new Date(findNextTime({ now, time: until, zone })),
  };
};
