import { PongError } from "src/utils/PongError";

/** Midnight of this day in UTC. */
export const readDay = (day: unknown) => {
  const text = `${day}`;
  const time = /^\d{4}-\d{2}-\d{2}$/.test(text) ? Date.parse(text) : NaN;

  // The 30th of February would silently be the 2nd of March.
  if (!Number.isNaN(time) && new Date(time).toISOString().startsWith(text)) {
    return time;
  }

  throw new PongError({
    code: "INVALID_DATA",
    message: `"${text}" is not a day. Write for example "2026-03-03"`,
  });
};
