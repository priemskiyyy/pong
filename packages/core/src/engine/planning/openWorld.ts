import { createEngine } from "src/engine/createEngine";
import { getToday } from "src/engine/getToday";
import { askOnce } from "src/engine/planning/askOnce";
import { Holds } from "src/engine/planning/Holds";
import { StandIn } from "src/engine/planning/StandIn";
import { watchFailures } from "src/engine/planning/watchFailures";
import { HeldClock } from "src/engine/time/HeldClock";
import { describeError } from "src/engine/values/describeError";
import type { Taken } from "src/types/internal/Taken";
import type { World } from "src/types/internal/World";

/** The real engine in a world of its own. It reaches no provider, tells no plugin what happened, and remembers what a plan has to say about one notification. */
export const openWorld = (
  { app, database, history, environment }: World,
  name: string,
) => {
  const clock = new HeldClock(new Date(environment.now()));
  const taken: { channel: string; letter: Taken }[] = [];
  const thrown = new Map<string, { error: unknown }>();
  const holds = new Holds(Infinity);
  const failures: Error[] = [];
  const blamed = new Map<unknown, string>();

  const describeFailure = (error: unknown) => {
    const plugin = blamed.get(error);

    if (plugin === undefined) {
      return `nobody could be asked about this person: ${describeError(error)}`;
    }

    return `the plugin "${plugin}" threw: ${describeError(error)}`;
  };

  const engine = createEngine({
    app: {
      ...app,
      development: null,
      people: new Map(
        [...app.people].map(([who, read]) => [
          who,
          askOnce((ids) => app.settle(read(ids))),
        ]),
      ),
      channels: new Map(
        [...app.channels].map(([channel, implementation]) => [
          channel,
          new StandIn(implementation, clock.now, (letter) =>
            taken.push({ channel, letter }),
          ).getChannel(),
        ]),
      ),
      plugins: [
        ...app.plugins.map((plugin) => ({
          ...watchFailures(app, plugin, (culprit, error) =>
            blamed.set(error, culprit),
          ),
          after: null,
          tracing: null,
        })),
        // Somebody who listens, or every error would be printed.
        {
          name: "plan",
          before: null,
          after: () => null,
          unlocks: null,
          counts: null,
          tracing: null,
        },
      ],
    },
    store: {
      type: "store",
      transaction: database.transaction,
      join: database.join,
      history,
    },
    environment: { ...environment, now: clock.now },
    witness: {
      handleHold: holds.add,
      handleLeave: () => null,
      handleThrow: ({ delivery, error }) => {
        if (getToday(app, delivery.notification.name) === name) {
          thrown.set(delivery.channel, { error });
        }
      },
      handleFailure: ({ notification, error }) => {
        if (notification === name) {
          failures.push(
            new Error(
              `Nobody knows what would happen to ${name}, because ${describeFailure(error)}`,
              { cause: error },
            ),
          );
        }
      },
    },
  });

  return { engine, clock, taken, thrown, holds, failures };
};
