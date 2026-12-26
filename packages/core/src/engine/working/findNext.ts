import { MINUTE } from "src/engine/time/MINUTE";
import { GRACE } from "src/engine/working/GRACE";
import type { Engine } from "src/types/internal/Engine";
import type { Next } from "src/types/internal/Next";

/** Looks at what waits, without taking anything. */
export const findNext = async ({
  app,
  store,
  environment,
}: Engine): Promise<Next> =>
  store.transaction(async (transaction) => {
    const { known, unknown, lease, ...found } =
      await transaction.deliveries.next({ known: app.known });

    const asks = found.asks.filter(
      ({ channel }) => typeof app.channels.get(channel)?.confirms === "object",
    );

    const channels: Next["channels"] = [];

    for (const { channel, due } of known) {
      const { free } = await transaction.pace.read(channel);

      channels.push({ channel, due, free });
    }

    const chores: Next["chores"] = [];

    if (lease !== null) {
      chores.push(lease);
    }

    // If another version is still busy with it, somebody has to look again after a while.
    if (unknown !== null) {
      chores.push(Math.max(unknown + GRACE, environment.now() + MINUTE));
    }

    return { channels, asks, chores };
  });
