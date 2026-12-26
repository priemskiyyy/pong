import { DAY } from "src/engine/time/DAY";
import { HOUR } from "src/engine/time/HOUR";
import { MINUTE } from "src/engine/time/MINUTE";

const UNITS = [
  { size: DAY, one: "day", many: "days" },
  { size: HOUR, one: "hour", many: "hours" },
  { size: MINUTE, one: "minute", many: "minutes" },
];

const count = (
  amount: number,
  { one, many }: { one: string; many: string },
) => {
  if (amount === 1) {
    return `1 ${one}`;
  }

  return `${amount} ${many}`;
};

/** How long that is, in the largest unit that says enough: "1 day 4 hours", "12 minutes". */
export const describeDistance = (duration: number) => {
  // What is due in 59 minutes and 59 seconds is due in an hour.
  let rest = Math.round(duration / MINUTE) * MINUTE;
  const words: string[] = [];

  for (const unit of UNITS) {
    const amount = Math.floor(rest / unit.size);

    if (amount > 0 && words.length < 2) {
      words.push(count(amount, unit));
    }

    rest -= amount * unit.size;
  }

  if (words.length === 0) {
    return "less than a minute";
  }

  return words.join(" ");
};
