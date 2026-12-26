/** What this person has seen: one message, or everything up to the newest one on the screen. */
export type Seen =
  { which: { id: string } } | { which: "all"; until: { id: string } };
