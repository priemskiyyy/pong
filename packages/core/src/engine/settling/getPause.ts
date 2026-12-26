const FIRST = 30_000;
const LONGEST = 3_600_000;
const SHORTEST = 1_000;

/** As long as the provider says, but never nothing. If it says nothing: half a minute, then twice as long each time, and never more than an hour. */
export const getPause = (after: number | null, tries: number) =>
  Math.max(after ?? Math.min(FIRST * 2 ** tries, LONGEST), SHORTEST);
