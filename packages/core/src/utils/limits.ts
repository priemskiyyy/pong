import { isNeverHeld } from "src/engine/plugins/isNeverHeld";
import { refuse } from "src/engine/setup/refuse";
import { toMilliseconds } from "src/engine/values/toMilliseconds";
import type { Decision } from "src/types/Decision";
import type { Duration } from "src/types/Duration";
import type { Moment } from "src/types/Moment";
import type { Plugin } from "src/types/Plugin";

/**
 * At most `max` for one person on one channel, over all notifications. Not for `urgent`: that is what the `limit` of a notification is for.
 *
 * @example
 * ```ts
 * plugins: [limits({ max: 30, within: "1h" })]
 * ```
 */
export const limits = ({
  max,
  within,
}: {
  max: number;
  within: Duration;
}): Plugin<"limits", never> => {
  if (!(max >= 1)) {
    refuse("limits() with this max lets nothing through");
  }

  if (toMilliseconds(within) === 0) {
    refuse("limits() with this within lets everything through");
  }

  return {
    "~pong": {
      type: "plugin",
      name: "limits",
      implementation: {
        before: async (moment: Moment): Promise<Decision> => {
          if (isNeverHeld(moment) || (await moment.sent.count(within)) < max) {
            return { status: "go" };
          }

          return { status: "drop" };
        },
        after: null,
        unlocks: null,
        counts: toMilliseconds(within),
        tracing: null,
      },
    },
  };
};
