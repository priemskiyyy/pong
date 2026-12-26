import type { Decision } from "src/types/Decision";
import type { Moment } from "src/types/Moment";
import type { Plugin } from "src/types/Plugin";

/**
 * Respects what people switched off. Not for `urgent`. Unlocks `prefer` and `default: "off"`.
 *
 * @example
 * ```ts
 * plugins: [preferences()]
 * ```
 */
export const preferences = (): Plugin<"preferences", "preferences"> => ({
  "~pong": {
    type: "plugin",
    name: "preferences",
    implementation: {
      before: ({ notification, preference }: Moment): Decision => {
        if (notification.kind !== "urgent" && preference === false) {
          return { status: "drop" };
        }

        return { status: "go" };
      },
      after: null,
      unlocks: { type: "preferences" },
      counts: null,
      tracing: null,
    },
  },
});
