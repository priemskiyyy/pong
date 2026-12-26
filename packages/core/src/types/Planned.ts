import type { Outcome } from "src/types/Outcome";

/**
 * What a send would do, without doing it. `at` is when a channel is through with it, and `outcome` is how it ends then: `submitted` if it would go. `held` says which plugin made it wait. `null` is a channel that was left out with `only`.
 *
 * @example
 * ```ts
 * const planned = await notify.chat.newMessage.plan({ to: bob, message, room });
 *
 * if (planned.status === "queued") {
 *   planned.channels.email?.at;
 * }
 * ```
 */
export type Planned<
  Names extends PropertyKey,
  PluginName extends string = never,
> =
  | {
      status: "queued" | "moved";
      channels: {
        [Name in Names]: {
          at: Date;
          outcome: Outcome<PluginName>;
          held: { by: PluginName; since: Date } | null;
        } | null;
      };
    }
  | { status: "duplicate" }
  | { status: "limited" };
