import { askPatiently } from "src/engine/delivering/askPatiently";
import { judgeTiming } from "src/engine/delivering/judgeTiming";
import { prepareMessages } from "src/engine/delivering/prepareMessages";
import { replaceGo } from "src/engine/delivering/replaceGo";
import { getToday } from "src/engine/getToday";
import type { Engine } from "src/types/internal/Engine";
import type { Prepared } from "src/types/internal/Prepared";
import type { Verdict } from "src/types/internal/Verdict";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** Asks everything again, right before a channel, and freezes what goes out. It writes nothing about the delivery: a worker that dies here has certainly sent nothing. */
export const prepare = async (
  engine: Engine,
  delivery: StoredDelivery,
): Promise<Prepared> => {
  const { app, store, environment } = engine;
  const now = environment.now();
  const ids = delivery.messages.map(({ id }) => id);

  const { messages, history, choices } = await store.transaction(
    async (transaction) => ({
      messages: await transaction.messages.read(ids),
      history: await transaction.history.read(ids),
      choices: await transaction.preferences.read(delivery.person),
    }),
  );

  const stored = new Set(messages.map(({ id }) => id));

  const timing = new Map(
    delivery.messages.map((member): [string, Verdict] => {
      if (!stored.has(member.id)) {
        return [member.id, { status: "missing" }];
      }

      return [member.id, judgeTiming(delivery, member, { history, now })];
    }),
  );

  if (![...timing.values()].some(({ status }) => status === "go")) {
    return { timing, verdicts: timing, ready: null };
  }

  const name = getToday(app, delivery.notification.name);

  const asked = await askPatiently(engine, delivery, { choices, now });

  if (asked.status !== "go") {
    return { timing, verdicts: replaceGo(timing, () => asked), ready: null };
  }

  return prepareMessages(engine, delivery, {
    name,
    now,
    messages,
    timing,
    asked,
  });
};
