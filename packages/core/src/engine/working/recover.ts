import { finishRest } from "src/engine/batching/finishRest";
import { recoverMember } from "src/engine/batching/recoverMember";
import { getRequest } from "src/engine/getRequest";
import { announce } from "src/engine/settling/announce";
import { settle } from "src/engine/settling/settle";
import { writeChange } from "src/engine/settling/writeChange";
import type { Change } from "src/types/internal/Change";
import type { Engine } from "src/types/internal/Engine";
import type { Lifecycle } from "src/types/internal/Lifecycle";

/** Takes back what a dead worker had. What it only prepared simply waits again. What it was handing over may have arrived. */
export const recover = async (engine: Engine): Promise<boolean> => {
  const { app, store, environment } = engine;

  const recovered = await store.transaction(async (transaction) => {
    const now = environment.now();
    const delivery = await transaction.deliveries.abandoned({ now });

    if (delivery === null) {
      return null;
    }

    const { lifecycle } = delivery;
    const channel = app.channels.get(delivery.channel);

    const wait = (state: Lifecycle): Change => ({
      deliveries: [{ ...delivery, due: now, lifecycle: state }],
      outcomes: new Map(),
    });

    const getChange = async (): Promise<Change> => {
      if (lifecycle.state !== "sending") {
        return wait({ state: "pending" });
      }

      const { request } = lifecycle;

      if (request.batch !== null) {
        return recoverMember(transaction, delivery, {
          id: request.batch,
          request,
          remembers: channel?.remembers,
          now,
        });
      }

      // Only a newer version knows if its provider would notice a second request.
      if (channel === undefined) {
        return wait({
          state: "doubtful",
          request,
          doubt: "crashed",
        });
      }

      return settle(
        delivery,
        lifecycle,
        { status: "doubt", reason: "crashed" },
        { remembers: channel.remembers, now },
      );
    };

    return {
      delivery,
      entries: await writeChange(transaction, delivery, await getChange(), {
        ids: environment.ids,
        now,
      }),
    };
  });

  if (recovered === null) {
    return false;
  }

  const { delivery, entries } = recovered;
  const batch = getRequest(delivery)?.batch ?? null;

  announce(engine, delivery, entries);

  if (batch !== null) {
    await finishRest(engine, batch);
  }

  return true;
};
