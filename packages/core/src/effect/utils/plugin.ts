import type { Effect } from "effect";
import type { Needs } from "src/effect/types/internal/Needs";
import type { Decision } from "src/types/Decision";
import type { PluginImplementation } from "src/types/internal/PluginImplementation";
import type { Moment } from "src/types/Moment";
import type { Plugin } from "src/types/Plugin";
import type { PongEvent } from "src/types/PongEvent";
import type { Recipient } from "src/types/Recipient";

/**
 * The same as `plugin()` of the core, but both functions answer with an Effect. The layer and the worker need what they need, because you hear about a send as well. `after` is never in the transaction of whoever sends.
 *
 * @example
 * ```ts
 * const audit = plugin({
 *   name: "audit",
 *   after: ({ type }) => Metrics.use((metrics) => metrics.count(type)),
 * });
 * ```
 */
export function plugin<
  const Name extends string,
  People = unknown,
  Asked = never,
  Told = never,
>(options: {
  name: Name;
  /** May this go now? */
  before?: (moment: Moment<People>) => Effect.Effect<Decision, unknown, Asked>;
  /** Hears everything that happened. Nothing it does changes anything. */
  after?: (event: PongEvent<People>) => Effect.Effect<unknown, unknown, Told>;
}): Plugin<Name, never, Recipient<People>> & Needs<Asked | Told>;

export function plugin({
  name,
  before,
  after,
}: {
  name: string;
  before?: NonNullable<PluginImplementation["before"]>;
  after?: (event: PongEvent) => unknown;
}): Plugin<string, never> & Needs {
  return {
    "~needs": {},
    "~pong": {
      type: "plugin",
      name,
      implementation: {
        before: before ?? null,
        after:
          after === undefined ? null : (event) => ({ "~told": after(event) }),
        unlocks: null,
        counts: null,
        tracing: null,
      },
    },
  };
}
