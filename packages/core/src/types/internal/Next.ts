/** What a worker finds when it looks at what waits. */
export type Next = {
  /** For each channel where something waits: when that is due, and when the speed of the channel lets it through. */
  channels: { channel: string; due: number; free: number }[];
  /** When the provider of a channel can be asked what became of its messages. */
  asks: { channel: string; due: number }[];
  /** When something has to be tidied up. */
  chores: number[];
};
