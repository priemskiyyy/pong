import { getNextAsk } from "src/engine/asking/getNextAsk";
import type { Engine } from "src/types/internal/Engine";

/** The most deliveries that one request asks about. */
const MAX = 100;

/** Takes the deliveries of a channel whose provider can be asked now, and writes down when to ask again before anybody asks. So no other server asks at the same time, and one that dies here costs only this one question. */
export const claimReceipts = async (
  { store, environment }: Engine,
  { channel, after }: { channel: string; after: number },
) =>
  store.transaction(async (transaction) => {
    const now = environment.now();

    const claimed = await transaction.deliveries.unconfirmed({
      channel,
      now,
      max: MAX,
    });

    for (const delivery of claimed) {
      const { lifecycle } = delivery;

      if (lifecycle.state === "done") {
        const left = lifecycle.left ?? now;
        const asks = getNextAsk({ left, after, now });

        await transaction.deliveries.write({
          ...delivery,
          lifecycle: { ...lifecycle, asks },
        });
      }
    }

    return claimed;
  });
