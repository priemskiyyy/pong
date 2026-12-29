import type { Clock } from "@priemskiyyy/noon";
import { is } from "@priemskiyyy/noon";
import { refuse } from "src/engine/setup/refuse";

export const readClock = (value: unknown): Clock => {
  // 0.1.0 also took "8:00", so it is in the databases of apps.
  const clock = `${value}`.replace(/^\d:/u, "0$&");

  if (is.clock(clock)) {
    return clock;
  }

  return refuse(
    `"${value}" is not a time of the day. Write for example "08:00" or "22:30"`,
  );
};
