import { DAY } from "src/engine/time/DAY";
import { MINUTE } from "src/engine/time/MINUTE";

const LONGEST = DAY / 2;

/** When to ask again if the provider does not know yet: the pause is as long as all the time so far, so it doubles, up to half a day. `null` a day after the first time, because then no answer comes any more. */
export const getNextAsk = ({
  left,
  after,
  now,
}: {
  left: number;
  after: number;
  now: number;
}) => {
  const pause = Math.min(Math.max(now - left, MINUTE), LONGEST);
  const next = now + pause;

  if (next > left + after + DAY) {
    return null;
  }

  return next;
};
