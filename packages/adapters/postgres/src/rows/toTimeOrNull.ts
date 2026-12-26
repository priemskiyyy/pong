import { toTime } from "src/rows/toTime";

export const toTimeOrNull = (milliseconds: number | null) => {
  if (milliseconds === null) {
    return null;
  }

  return toTime(milliseconds);
};
