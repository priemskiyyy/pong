import { findLatest } from "src/development/findLatest";
import { Notebook } from "src/development/Notebook";
import { SkippingClock } from "src/development/SkippingClock";
import { startPage } from "src/development/startPage";
import { StandIn } from "src/engine/planning/StandIn";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Rehearsal } from "src/types/internal/Rehearsal";

/** The app as it is, but nothing in it reaches a provider, and the clock can skip ahead. */
export const createRehearsal = (
  app: AppImplementation,
  { port }: { port: number },
): Rehearsal => {
  const clock = new SkippingClock();
  const notebook = new Notebook();

  const standIns = new Map(
    [...app.channels].map(([name, channel]) => [
      name,
      new StandIn(channel, clock.now, ({ written, ...taken }) =>
        notebook.addLetter({ ...taken, channel: name }),
      ),
    ]),
  );

  return {
    app: {
      ...app,
      channels: new Map(
        [...standIns].map(([name, standIn]) => [name, standIn.getChannel()]),
      ),
    },
    now: clock.now,
    witness: {
      handleHold: notebook.holds.add,
      handleFailure: () => null,
      handleThrow: notebook.addError,
      handleLeave: notebook.addLeaving,
    },
    start: async (engine) => {
      // Somebody skipped a day and started the app again. For what waits in the store, it is tomorrow.
      clock.moveTo(await findLatest(engine));

      return startPage(engine, { port, clock, notebook, standIns });
    },
  };
};
