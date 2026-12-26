import type { Values } from "src/types/internal/Values";

/** When a channel of a notification goes, and what it says. */
export type ChannelPlan = {
  /** In milliseconds. */
  after: number;
  /** The channel that has to fail first. `seen` is not one: whoever saw it gets nothing more anyway. */
  unless: string | null;
  content: ((message: Values) => unknown) | null;
  startsOff: boolean;
};
