import type { Confirms } from "src/types/Confirms";
import type { Duration } from "src/types/Duration";

/** Whatever is said later names the id, and finds no message without it. */
type Submitted<Confirming> = "never" extends Confirming
  ? { status: "submitted"; id?: string | undefined }
  : { status: "submitted"; id: string };

/**
 * What a provider said about one message. There is no answer for "nobody knows": a channel throws then. `busy` means that it took nothing, and Pong asks again later. If somebody has to do something about it, such as renew a key, `because` tells them: Pong reports it like something that was thrown. `unwanted` means that they wanted no more of it before, such as with "STOP", so nothing arrived now. This notification does not try the channel for them again, unless it is `urgent`, or they switch it on with `preferences()`. A channel with `confirms: "webhook"` answers with an `Answer<"webhook">`, and that has an `id` for what was `submitted`.
 *
 * @example
 * ```ts
 * const answer: Answer = { status: "busy", after: "30s" };
 *
 * const locked: Answer = {
 *   status: "busy",
 *   because: new Error("The key is wrong"),
 * };
 *
 * const named: Answer<"webhook"> = { status: "submitted", id: "SM1" };
 * ```
 */
export type Answer<Confirming extends Confirms = "never"> =
  | Submitted<Confirming>
  | { status: "rejected"; reason: "refused" | "address-gone" | "unwanted" }
  | {
      status: "busy";
      after?: Duration | undefined;
      because?: Error | undefined;
    };
