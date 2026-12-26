import { getToday } from "src/engine/getToday";
import { readPersonKey } from "src/engine/values/readPersonKey";
import type { Engine } from "src/types/internal/Engine";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** An error of our user's own code, or of a provider. It is never silent. */
export const reportThrow = (
  { app, environment, reporter, witness }: Engine,
  delivery: StoredDelivery,
  error: unknown,
) => {
  const { notification, person, channel } = delivery;
  const at = new Date(environment.now());

  witness?.handleThrow({ at, delivery, error });
  reporter.report([
    {
      type: "threw",
      at,
      notification: {
        ...notification,
        name: getToday(app, notification.name),
      },
      to: readPersonKey(person),
      channel,
      error,
    },
  ]);
};
