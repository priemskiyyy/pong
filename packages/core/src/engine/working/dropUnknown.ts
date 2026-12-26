import { announce } from "src/engine/settling/announce";
import { writeChange } from "src/engine/settling/writeChange";
import { GRACE } from "src/engine/working/GRACE";
import type { Change } from "src/types/internal/Change";
import type { EndedOutcome } from "src/types/internal/EndedOutcome";
import type { Engine } from "src/types/internal/Engine";
import type { StoredDelivery } from "src/types/StoredDelivery";

const getChange = (delivery: StoredDelivery, now: number): Change => {
  const { messages, lifecycle } = delivery;

  const end = (outcome: EndedOutcome): Change["outcomes"] =>
    new Map(messages.map(({ id }) => [id, outcome]));

  if (lifecycle.state !== "doubtful") {
    return {
      deliveries: [],
      outcomes: end({ status: "failed", reason: "outdated" }),
    };
  }

  return {
    deliveries: [
      {
        ...delivery,
        lifecycle: { state: "done", left: now, receipts: [], asks: null },
      },
    ],
    outcomes: end({ status: "indeterminate", reason: lifecycle.doubt }),
  };
};

/** Ends what nobody can send any more, because its notification or its channel is gone. Not at once: during a deploy, a worker of another version may know it. */
export const dropUnknown = async (engine: Engine): Promise<boolean> => {
  const { app, store, environment } = engine;

  const dropped = await store.transaction(async (transaction) => {
    const now = environment.now();

    const delivery = await transaction.deliveries.unknown({
      known: app.known,
      before: now - GRACE,
    });

    if (delivery === null) {
      return null;
    }

    const change = getChange(delivery, now);

    return {
      delivery,
      entries: await writeChange(transaction, delivery, change, {
        ids: environment.ids,
        now,
      }),
    };
  });

  if (dropped === null) {
    return false;
  }

  announce(engine, dropped.delivery, dropped.entries);

  return true;
};
