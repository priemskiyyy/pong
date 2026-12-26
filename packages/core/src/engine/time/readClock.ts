import { PongError } from "src/utils/PongError";

/** The minutes since midnight. */
export const readClock = (clock: unknown) => {
  const [, hours, minutes] = /^(\d{1,2}):(\d{2})$/.exec(`${clock}`) ?? [];
  const time = Number(hours) * 60 + Number(minutes);

  if (Number(minutes) < 60 && time < 1440) {
    return time;
  }

  throw new PongError({
    code: "INVALID_CONFIGURATION",
    message: `"${clock}" is not a time of the day. Write for example "08:00" or "22:30"`,
  });
};
