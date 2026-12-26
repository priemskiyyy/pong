import type { ChannelName } from "src/oracles/types/ChannelName";

/** One time that the app asked for a message on a channel: the first time, a move, or once more by hand. */
export type Ticket = {
  type: "first" | "moved" | "by hand";
  channel: ChannelName;
  event: number;
  /** The minute from which it may go. */
  due: number;
  title: string;
};
