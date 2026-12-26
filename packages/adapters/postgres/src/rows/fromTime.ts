const SHAPE =
  /^(\d{4,6})(-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d+))?([+-])(\d\d):(\d\d)(?::(\d\d))?$/;

const toNumber = (digits: string | undefined) =>
  Number.parseInt(digits ?? "0", 10);

/** Postgres writes the time of the zone that the connection is in. A second can have six digits behind it, the offset of an old time has seconds, too, and in the east the year 9999 ends as the year 10000. `Date.parse` reads none of that. */
export const fromTime = (time: string) => {
  const found = SHAPE.exec(time);

  if (found === null) {
    throw new TypeError(`"${time}" is no time`);
  }

  const [, year = "", rest = "", digits = "", sign, ...offsets] = found;
  const [hours, minutes, seconds] = offsets.map(toNumber);
  const offset = ((hours ?? 0) * 60 + (minutes ?? 0)) * 60 + (seconds ?? 0);
  const local = Date.parse(`+${year.padStart(6, "0")}${rest}Z`);
  const micros = toNumber(digits.padEnd(6, "0"));
  const thousandths = micros % 1000;

  return (
    local +
    (sign === "-" ? offset : -offset) * 1000 +
    (micros - thousandths) / 1000 +
    thousandths / 1000
  );
};
