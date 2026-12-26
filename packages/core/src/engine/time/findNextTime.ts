import { getLocalTime } from "src/engine/time/getLocalTime";
import { MINUTE } from "src/engine/time/MINUTE";

const DAY = 1440;

/** The next time it is that late in this zone, also on the day the clocks change. A time that this day does not have moves on by the hour that is missing. */
export const findNextTime = ({
  now,
  time,
  zone,
}: {
  now: number;
  time: number;
  zone: string;
}) => {
  const start = Math.floor(now / MINUTE);
  const today = getLocalTime(now, zone);
  // By then, the clocks have changed if they do so before the time we look for.
  const later = getLocalTime(now + DAY * MINUTE, zone);
  const change = (later - today + DAY) % DAY;

  const getWait = (from: number) => (time - from + DAY) % DAY || DAY;

  const isRight = (wait: number) =>
    getLocalTime((start + wait) * MINUTE, zone) === time;

  const changed = getWait(later);
  const waits = [changed, changed + DAY].filter(isRight);
  const unchanged = getWait(today);

  const isForward = change > 0 && change < DAY / 2;

  // If the clocks go forward, this one is right, or it is the one that moves on.
  if (isForward || isRight(unchanged)) {
    waits.push(unchanged);
  }

  return (start + Math.min(...waits)) * MINUTE;
};
