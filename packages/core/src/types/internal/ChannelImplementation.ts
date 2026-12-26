import type { Confirms } from "src/types/Confirms";
import type { Outgoing } from "src/types/Outgoing";
import type { Shown } from "src/types/Shown";

/** A channel as the engine sees it. Every time is in milliseconds. */
export type ChannelImplementation = {
  content: (shown: Shown) => unknown;
  /** Makes content plain. Without it, it is plain already. */
  render: ((content: unknown) => unknown) | null;
  send: (message: Outgoing & { signal: AbortSignal }) => Promise<unknown>;
  /** May it carry a secret? */
  isPrivate: boolean;
  isSilent: boolean;
  /** Does it open a page of the app, instead of a link? */
  opensPage: boolean;
  isInbox: boolean;
  /** How long the provider remembers a key. */
  remembers: number | null;
  /** The time between two messages, or 0. */
  pace: { total: number; address: number };
  /** Many in one request, or `null` if every message goes out alone. */
  batch: {
    max: number;
    /** Without it, everything can stand in a batch. */
    fits: ((message: Outgoing) => unknown) | null;
    send: (batch: {
      key: string;
      messages: Outgoing[];
      signal: AbortSignal;
    }) => Promise<unknown>;
  } | null;
  confirms:
    | Extract<Confirms, string>
    | {
        after: number;
        check: (messages: { id: string }[]) => Promise<unknown>;
      };
};
