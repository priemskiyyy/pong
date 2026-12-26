import type { Plugin } from "src/types/Plugin";
import type { PluginOptions } from "src/types/PluginOptions";
import type { Recipient } from "src/types/Recipient";

/**
 * A plugin of your own. It can wait, drop and watch, and `dropped` says its name.
 *
 * @example
 * ```ts
 * export const noNews = plugin({
 *   name: "noNews",
 *   before: ({ notification }) => {
 *     if (notification.kind === "news") {
 *       return { status: "drop" };
 *     }
 *
 *     return { status: "go" };
 *   },
 * });
 * ```
 */
export function plugin<const Name extends string, People = unknown>(
  options: PluginOptions<Name, People>,
): Plugin<Name, never, Recipient<People>>;

export function plugin({
  name,
  before,
  after,
}: PluginOptions<string>): Plugin<string, never> {
  return {
    "~pong": {
      type: "plugin",
      name,
      implementation: {
        before: before ?? null,
        after: after ?? null,
        unlocks: null,
        counts: null,
        tracing: null,
      },
    },
  };
}
