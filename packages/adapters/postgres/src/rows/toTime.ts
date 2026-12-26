/** A time in milliseconds as Postgres keeps it, to the microsecond. Rounded up, so that nothing is ever a moment too early. */
export const toTime = (milliseconds: number) => {
  const microseconds = Math.ceil(milliseconds * 1000);
  const whole = Math.floor(microseconds / 1000);
  const rest = `${microseconds - whole * 1000}`.padStart(3, "0");

  return new Date(whole).toISOString().replace("Z", `${rest}Z`);
};
