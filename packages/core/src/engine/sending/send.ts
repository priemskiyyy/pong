import { compareTexts } from "src/engine/compareTexts";
import { getNames } from "src/engine/getNames";
import { getNotification } from "src/engine/getNotification";
import { readData } from "src/engine/sending/readData";
import { readOnly } from "src/engine/sending/readOnly";
import { readTimes } from "src/engine/sending/readTimes";
import { runInTransaction } from "src/engine/sending/runInTransaction";
import { sendToPerson } from "src/engine/sending/sendToPerson";
import { readTrace } from "src/engine/tracing/readTrace";
import { readPersonKey } from "src/engine/values/readPersonKey";
import type { Engine } from "src/types/internal/Engine";
import type { SendRequest } from "src/types/internal/SendRequest";
import type { PongEvent } from "src/types/PongEvent";
import type { Queued } from "src/types/Queued";

/** Writes everything down and returns. Nothing is sent here. */
export const send = async (
  engine: Engine,
  { name, people, input, tx, at, only }: SendRequest,
): Promise<Queued[]> => {
  const { app, environment, reporter } = engine;
  const notification = getNotification(app, name);
  const { data, key, group } = await readData(app, notification, input);
  const chosen = readOnly(notification, only);
  const names = getNames(app, name);
  const trace = readTrace(engine);

  const getTime = await readTimes(app, {
    who: notification.who,
    people,
    at,
  });

  const locks = people.flatMap((person) => [
    `same ${name} ${person} ${key}`,
    ...(group === null ? [] : [`group ${name} ${person} ${group}`]),
    ...(notification.limit === null ? [] : [`limit ${name} ${person}`]),
  ]);

  const { now, answered } = await runInTransaction(
    engine,
    tx,
    async (transaction) => {
      // Always in the same order, so that two sends to the same people never wait for each other.
      for (const lock of [...new Set(locks)].sort()) {
        await transaction.lock(lock);
      }

      // Whoever had these locks before may have taken a while.
      const now = environment.now();
      const answered: { index: number; person: string; answer: Queued }[] = [];

      // This can throw, and then nothing is written yet for anybody.
      const plans = people
        .map((person, index) => ({ index, person, at: getTime(person, now) }))
        .sort((one, other) => compareTexts(one.person, other.person));

      // The messages of all of them come before the first delivery, as with everybody who locks both.
      if (plans.length > 1) {
        for (const { person } of plans) {
          await transaction.messages.withKey({ names, person, key });
        }
      }

      for (const plan of plans) {
        const answer = await sendToPerson(
          {
            transaction,
            ids: environment.ids,
            now,
            notification,
            names,
            data,
            key,
            group,
            only: chosen,
            trace,
            isPlanned: at !== undefined,
          },
          plan,
        );

        answered.push({ ...plan, answer });
      }

      answered.sort((one, other) => one.index - other.index);

      return { now, answered };
    },
  );

  reporter.report(
    answered.map(({ person, answer }): PongEvent => ({
      type: answer.status,
      at: new Date(now),
      notification: { name, kind: notification.kind },
      to: readPersonKey(person),
    })),
  );

  return answered.map(({ answer }) => answer);
};
