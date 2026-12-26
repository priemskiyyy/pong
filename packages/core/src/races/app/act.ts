import { assertUnreachable } from "src/engine/values/assertUnreachable";
import { finishAll } from "src/races/app/finishAll";
import { tell } from "src/races/app/tell";
import { toHandle } from "src/races/app/toHandle";
import type { Town } from "src/races/app/Town";
import { BOB } from "src/races/BOB";
import type { Action } from "src/races/types/Action";

/** Begins something, and does not wait for it: a worker can be busy for many rounds. */
export const act = async (town: Town, action: Action) => {
  const { jobs, provider, scheduler, transaction, web, workers } = town;

  if (action.type === "open") {
    transaction.open();

    return;
  }

  if (action.type === "commit" || action.type === "roll back") {
    jobs.start(
      action,
      async () => {
        await transaction.close(
          { isCommit: action.type === "commit", getRound: () => jobs.round },
          (close) => scheduler.defer(action.type, close),
        );

        return null;
      },
      transaction.getNumber(),
    );

    return;
  }

  if (action.type === "send") {
    const { send } = toHandle(web, action.id);

    if (!action.isInside) {
      jobs.start(action, async () => (await send({ tx: "none" })).status);

      return;
    }

    transaction.join(({ tx, number }) => {
      const work = async () => (await send({ tx })).status;

      return jobs.start(action, work, number).end;
    });

    return;
  }

  if (action.type === "seen" || action.type === "cancel") {
    const handle = toHandle(web, action.id);

    jobs.start(action, async () => {
      await handle[action.type]();

      return null;
    });

    return;
  }

  if (action.type === "prefer") {
    jobs.start(action, async () => {
      await web.world.notify.app.chat.prefer({
        to: BOB,
        channels: { push: action.isOn },
      });

      return null;
    });

    return;
  }

  if (action.type === "forget") {
    jobs.start(action, async () => {
      await web.world.person({ user: BOB }).forget();

      return null;
    });

    return;
  }

  if (action.type === "trouble") {
    jobs.start(action, async () => {
      town.isInTrouble = action.isOn;

      return null;
    });

    return;
  }

  if (action.type === "work") {
    const worker = workers[action.server];

    if (worker.job?.state === "running") {
      return;
    }

    provider.begin(worker.name);
    worker.nap.plan(action.nap);
    worker.job = jobs.start(action, async () => {
      await worker.world.advance("0m");
      worker.nap.plan(null);

      return null;
    }).job;

    return;
  }

  if (action.type === "wake") {
    workers[action.server].nap.end();

    return;
  }

  if (action.type === "die") {
    const { job, kill } = workers[action.server];

    if (job?.state === "running") {
      job.state = "dead";
    }

    kill();
    town.replace(action.server);

    return;
  }

  if (action.type === "take") {
    provider.take(action.request);

    return;
  }

  if (action.type === "answer") {
    provider.answer(action.request, action.answer);

    return;
  }

  if (action.type === "tell") {
    const request = provider.find(action.request);
    const told = { status: action.told, isKnown: false };

    request.told.push(told);
    jobs.start(action, () => tell(town, web, request, told));

    return;
  }

  if (action.type === "pass") {
    jobs.start(action, async () => {
      await scheduler.defer("time passes", () => town.pass(action.minutes));

      return null;
    });

    return;
  }

  if (action.type === "rest") {
    // As one task, so that tear waits for it also while it is between two statements.
    await scheduler.run(() => scheduler.defer("rest", () => finishAll(town)));

    return;
  }

  return assertUnreachable(action);
};
