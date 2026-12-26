/** What every line of the page names. */
export type Row = {
  channel: string;
  notification: string;
  /** `null` if nobody knows any more, because the person was forgotten. */
  to: { who: string; id: unknown } | null;
};
