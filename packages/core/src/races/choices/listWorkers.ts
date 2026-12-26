import { weigh } from "src/races/choices/weigh";
import { SERVERS } from "src/races/SERVERS";
import type { Snapshot } from "src/races/types/Snapshot";
import type { Weighed } from "src/races/types/Weighed";

/** What can happen to the workers. */
export const listWorkers = (
  { jobs, asleep }: Snapshot,
  naps: number,
): Weighed[] =>
  SERVERS.flatMap((server) => {
    if (asleep.includes(server)) {
      return [
        ...weigh(20, [{ type: "wake", server }]),
        ...weigh(10, [{ type: "die", server }]),
      ];
    }

    const isBusy = jobs.some(
      ({ action, state }) =>
        state === "running" &&
        action.type === "work" &&
        action.server === server,
    );

    if (isBusy) {
      return weigh(10, [{ type: "die", server }]);
    }

    return [
      ...weigh(30, [{ type: "work", server, nap: null }]),
      ...weigh(
        1,
        Array.from({ length: naps }, (_, index) => ({
          type: "work",
          server,
          nap: index + 1,
        })),
      ),
    ];
  });
