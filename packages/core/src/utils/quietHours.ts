import { noon } from "@priemskiyyy/noon";
import { isNeverHeld } from "src/engine/plugins/isNeverHeld";
import { readClock } from "src/engine/time/readClock";
import type { Decision } from "src/types/Decision";
import type { Hours } from "src/types/Hours";
import type { Moment } from "src/types/Moment";
import type { Plugin } from "src/types/Plugin";
import type { Recipient } from "src/types/Recipient";

const readHours = ({ from, until }: Hours): Hours => ({
  from: readClock(from),
  until: readClock(until),
});

/**
 * Waits for the morning, in the zone of the person. What is `urgent` goes at once, and so does a channel that is `silent`, such as an inbox. With a function, everybody has hours of their own.
 *
 * @example
 * ```ts
 * plugins: [quietHours({ from: "22:00", until: "08:00" })]
 *
 * const ownHours = quietHours(({ id }: Recipient<typeof people>) => db.hoursOf(id));
 * ```
 */
export function quietHours<To extends Recipient = Recipient>(
  hours: Hours | ((to: To) => Hours | "never" | Promise<Hours | "never">),
): Plugin<"quietHours", never, NoInfer<To>>;

export function quietHours(
  hours:
    Hours | ((to: Recipient) => Hours | "never" | Promise<Hours | "never">),
): Plugin<"quietHours", never> {
  if (typeof hours !== "function") {
    // Throws now, and not at night.
    readHours(hours);
  }

  return {
    "~pong": {
      type: "plugin",
      name: "quietHours",
      implementation: {
        before: async (moment: Moment): Promise<Decision> => {
          const { now, to } = moment;

          if (isNeverHeld(moment)) {
            return { status: "go" };
          }

          const mine = typeof hours === "function" ? await hours(to) : hours;

          if (mine === "never") {
            return { status: "go" };
          }

          const place = noon(to.zone, { now: () => now.getTime() });
          const until = place.quiet(readHours(mine));

          if (until === null) {
            return { status: "go" };
          }

          return { status: "wait", until };
        },
        after: null,
        unlocks: null,
        counts: null,
        tracing: null,
      },
    },
  };
}
