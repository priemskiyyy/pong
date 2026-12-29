import type { Clock } from "@priemskiyyy/noon";
import { is } from "@priemskiyyy/noon";
import { refuse } from "src/engine/setup/refuse";

export const readClock = (clock: unknown): Clock => {
  if (is.clock(clock)) {
    return clock;
  }

  return refuse(
    `"${clock}" is not a time of the day. Write for example "08:00" or "22:30"`,
  );
};
