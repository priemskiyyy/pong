import { DAY } from "src/engine/time/DAY";
import { getWallTime } from "src/engine/time/getWallTime";
import { MINUTE } from "src/engine/time/MINUTE";

/** When it is that late on this day in this zone. A time that this day does not have moves on by what is missing. One that comes twice is the first one. */
export const findTimeOn = ({
  day,
  time,
  zone,
}: {
  /** Its midnight in UTC. */
  day: number;
  time: number;
  zone: string;
}) => {
  const wall = day + time * MINUTE;

  const guess = (near: number) => wall - (getWallTime(near, zone) - near);
  const isRight = (moment: number) => getWallTime(moment, zone) === wall;

  // If the clocks change around that time, one of these is before it and the other one after it.
  const before = guess(wall - DAY);
  const after = guess(wall + DAY);

  if (!isRight(before) && isRight(after)) {
    return after;
  }

  return before;
};
