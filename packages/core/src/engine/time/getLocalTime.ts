import { DAY } from "src/engine/time/DAY";
import { getWallTime } from "src/engine/time/getWallTime";
import { MINUTE } from "src/engine/time/MINUTE";

/** The minutes since midnight in this zone. Throws if nobody knows the zone. */
export const getLocalTime = (now: number, zone: string) => {
  const wall = getWallTime(now, zone);

  return (wall - Math.floor(wall / DAY) * DAY) / MINUTE;
};
