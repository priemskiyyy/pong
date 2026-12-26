import type { Kind } from "src/types/Kind";
import type { Outcome } from "src/types/Outcome";
import type { Recipient } from "src/types/Recipient";

type Whose<To> = To extends { who: infer Who; id: infer Id }
  ? { who: Who; id: Id }
  : never;

/**
 * Everything that happens, for `analytics()` and for the `after` of a plugin. Every answer of a send is an event too, so nothing is stopped in silence. An event never carries data, content or an address, but the error of `threw` is the one that your own code or a provider threw. If you send in your own transaction, `queued` comes before it is committed. With `PongEvent<typeof people>` the type knows every id.
 *
 * @example
 * ```ts
 * const track = (event: PongEvent) => console.log(event.type, event.notification.name);
 * ```
 */
export type PongEvent<People = unknown> = {
  at: Date;
  notification: { name: string; kind: Kind };
  to: Whose<Recipient<People>>;
} & (
  | { type: "queued" }
  | { type: "moved" }
  | { type: "duplicate" }
  | { type: "limited" }
  | { type: "seen" }
  | { type: "outcome"; channel: string; outcome: Outcome<string> }
  /** Your own code threw, or a provider did. */
  | { type: "threw"; channel: string; error: unknown }
);
