import { getLease } from "src/engine/getLease";
import { getRequest } from "src/engine/getRequest";
import type { Engine } from "src/types/internal/Engine";
import type { Known } from "src/types/internal/Known";
import type { Lifecycle } from "src/types/internal/Lifecycle";
import type { Kind } from "src/types/Kind";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** A batch is one request, whoever is in it. Alone, every address is one. What is not prepared yet pays for the others later. */
const countRequests = (delivery: StoredDelivery) => {
  const request = getRequest(delivery);

  if (request === null || request.batch !== null) {
    return 1;
  }

  return request.seats;
};

/** Takes the most urgent one that is due on this channel, for a limited time. The speed of the channel comes first, so that nothing is prepared that cannot go. */
export const takeDue = async (
  { app, store, environment }: Engine,
  known: Known,
  {
    kinds,
    isAboard = false,
  }: {
    kinds: Kind[];
    /** It joins a batch that has paid for the speed of the channel already. */
    isAboard?: boolean;
  },
): Promise<StoredDelivery | null> => {
  const { channel } = known;
  const pause = app.channels.get(channel)?.pace.total ?? 0;

  return store.transaction(async (transaction) => {
    const now = environment.now();

    if (pause > 0) {
      await transaction.lock(`pace ${channel}`);
    }

    const { free } =
      pause > 0 ? await transaction.pace.read(channel) : { free: 0 };

    if (free > now && !isAboard) {
      return null;
    }

    const delivery = await transaction.deliveries.due({ known, kinds, now });

    if (delivery === null) {
      return null;
    }

    const { lifecycle } = delivery;

    // After a doubt it is a request of its own, so it waits until the channel is free, and pays.
    const isPaid = isAboard && lifecycle.state !== "doubtful";

    if (free > now && !isPaid) {
      return null;
    }

    if (pause > 0 && !isPaid) {
      await transaction.pace.write({
        name: channel,
        free: now + pause * countRequests(delivery),
        person: null,
      });
    }

    const getTaken = (): Lifecycle => {
      if (lifecycle.state !== "doubtful") {
        const isGroup = delivery.messages.length > 1;
        const work = isGroup ? "prepareGroup" : "prepareOne";

        return {
          state: "claimed",
          lease: getLease(environment, { now, work }),
        };
      }

      // After a doubt, the same request goes out again.
      const lease = getLease(environment, { now, work: "send" });

      return { ...lifecycle, state: "sending", lease };
    };

    const taken = { ...delivery, lifecycle: getTaken() };

    await transaction.deliveries.write(taken);

    return taken;
  });
};
