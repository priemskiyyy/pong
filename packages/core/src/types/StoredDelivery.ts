import type { Lifecycle } from "src/types/internal/Lifecycle";
import type { Kind } from "src/types/Kind";

/**
 * One message, or a group of them, on its way through one channel. Every time is in milliseconds.
 *
 * @example
 * ```ts
 * const isFinal = ({ lifecycle }: StoredDelivery) => lifecycle.state === "done";
 * ```
 */
export type StoredDelivery = {
  id: string;
  notification: { name: string; kind: Kind };
  channel: string;
  person: string;
  /** While it waits, new messages of the same group join it. */
  group: string | null;
  /** The channel that has to fail first. */
  unless: string | null;
  /** The moment it was sent, or the one it was planned for. */
  start: number;
  due: number;
  /** What can wake it before `due`, or `time` if nothing can. */
  waits:
    | { for: "time" }
    /** The channel in `unless` ends. */
    | { for: "channel" }
    /** Its address takes only so many in a while. Those with a smaller place go first. */
    | { for: "line"; line: string; place: number };
  /** How often in a row a provider was busy, or how often nobody knew if it arrived. Every pause is longer than the one before. */
  tries: number;
  lifecycle: Lifecycle;
  messages: {
    id: string;
    expires: number;
    /** How often the user's own code failed for it. */
    threw: number;
    /** Somebody saw or cancelled it when it was maybe sent already. */
    stopped: "seen" | "cancelled" | null;
  }[];
  /** What an inbox shows of it. */
  copy: { title: string; text: string; link: string } | null;
};
