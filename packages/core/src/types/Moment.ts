import type { Duration } from "src/types/Duration";
import type { Kind } from "src/types/Kind";
import type { Recipient } from "src/types/Recipient";

/**
 * What a plugin sees right before a channel. It never sees data, content or an address. With `Moment<typeof people>` the type knows every id.
 *
 * @example
 * ```ts
 * const before = ({ notification }: Moment): Decision =>
 *   notification.kind === "news" ? { status: "drop" } : { status: "go" };
 * ```
 */
export type Moment<People = unknown> = {
  now: Date;
  notification: { name: string; kind: Kind };
  channel: { name: string; silent: boolean };
  to: Recipient<People>;
  /** How many this person got on this channel. A store that cleans up what is over cannot count further back than its history. */
  sent: { count: (within: Duration) => Promise<number> };
  /** `false` if this person switched off the channel or this notification on it, `true` if they said yes to it. If they said nothing: `false` where it starts off, and otherwise `null`. */
  preference: boolean | null;
};
