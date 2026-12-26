import { askPerson } from "src/engine/delivering/askPerson";
import { waitUntil } from "src/engine/delivering/waitUntil";
import { getToday } from "src/engine/getToday";
import { reportThrow } from "src/engine/reportThrow";
import { MINUTE } from "src/engine/time/MINUTE";
import { withPatience } from "src/engine/values/withPatience";
import type { Asked } from "src/types/internal/Asked";
import type { Choice } from "src/types/internal/Choice";
import type { Engine } from "src/types/internal/Engine";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** Asks about the person, but not for ever. Neither the person nor a plugin says anything about the message, so an error is never a reason to give it up. */
export const askPatiently = async (
  engine: Engine,
  delivery: StoredDelivery,
  { choices, now }: { choices: Choice[]; now: number },
): Promise<Asked> => {
  const { app, environment, witness } = engine;
  const name = getToday(app, delivery.notification.name);

  const asked = await withPatience(environment.patience, () =>
    askPerson(engine, delivery, { name, choices, now }),
  ).catch((error: unknown): Asked => {
    reportThrow(engine, delivery, error);
    witness?.handleFailure({ notification: name, error });

    return waitUntil(now + MINUTE);
  });

  if (asked.status === "wait" && asked.by !== null) {
    witness?.handleHold({
      delivery: delivery.id,
      by: asked.by,
      since: new Date(now),
      until: new Date(asked.until),
    });
  }

  return asked;
};
