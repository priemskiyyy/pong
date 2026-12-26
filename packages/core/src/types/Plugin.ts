import type { PluginImplementation } from "src/types/internal/PluginImplementation";
import type { Recipient } from "src/types/Recipient";
import type { Unlock } from "src/types/Unlock";

/**
 * Something that can wait, drop and watch. A plugin never changes a message and never forces one out, so their order does not matter. Let TypeScript infer the type of `consent()`, `secrets()` and `preferences()`, or it forgets what they allow. `To` are the people whose ids it reads: with an app that has others, it does not compile.
 *
 * @example
 * ```ts
 * const audit: Plugin<"audit"> = plugin({ name: "audit", after: ({ type }) => console.log(type) });
 * ```
 */
export type Plugin<
  Name extends string = string,
  Unlocks extends Unlock = Unlock,
  To = Recipient,
> = {
  "~pong": {
    type: "plugin";
    name: Name;
    types?: { unlocks: Unlocks; asks: (to: To) => unknown } | undefined;
    implementation: PluginImplementation;
  };
};
