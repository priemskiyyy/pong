import type { Plugin } from "src/types/Plugin";
import type { PongEvent } from "src/types/PongEvent";
import type { Recipient } from "src/types/Recipient";

/**
 * Hands you every event. An event never carries data, content or an address.
 *
 * @example
 * ```ts
 * plugins: [analytics({ track: ({ type, notification }) => trace.track(type, notification) })]
 * ```
 */
export function analytics<People = unknown>(options: {
  track: (event: PongEvent<People>) => unknown;
}): Plugin<"analytics", never, Recipient<People>>;

export function analytics({
  track,
}: {
  track: (event: PongEvent) => unknown;
}): Plugin<"analytics", never> {
  return {
    "~pong": {
      type: "plugin",
      name: "analytics",
      implementation: {
        before: null,
        after: track,
        unlocks: null,
        counts: null,
        tracing: null,
      },
    },
  };
}
