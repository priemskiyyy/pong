const FIRST = 100;
const LONGEST = 1_000;

/** Stands in for the one of the core in the crash run, a few hundred times shorter. */
export const getPause = (after: number | null, tries: number) =>
  after ?? Math.min(FIRST * 2 ** tries, LONGEST);
