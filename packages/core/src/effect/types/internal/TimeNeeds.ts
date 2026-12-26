/** Nine o'clock is another moment for everybody, so that one has to look up where they are. A date is the same for all. */
export type TimeNeeds<When, Services> = [When] extends [Date]
  ? never
  : Services;
