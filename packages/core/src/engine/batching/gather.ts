import { deliver } from "src/engine/delivering/deliver";
import { deliverPrepared } from "src/engine/delivering/deliverPrepared";
import { payForMore } from "src/engine/delivering/payForMore";
import { prepare } from "src/engine/delivering/prepare";
import { takeDue } from "src/engine/delivering/takeDue";
import { HANDS } from "src/engine/HANDS";
import { workThrough } from "src/engine/values/workThrough";
import type { Boarding } from "src/types/internal/Boarding";
import type { Engine } from "src/types/internal/Engine";
import type { Known } from "src/types/internal/Known";
import type { Kind } from "src/types/Kind";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** A code never waits until others are ready. */
const KINDS: Kind[] = ["activity", "news"];

/** Takes what is due now, and prepares it, until the batch is full. It never waits for more to come. Whoever does not fit goes alone, so with all hands full of them, nobody else gets in: they would wait until their time is over. Whoever is not ready in time goes alone, and `late` ends with the last of them. */
export const gather = async (
  engine: Engine,
  known: Known,
  { first, max }: { first: StoredDelivery; max: number },
): Promise<{ boarded: Boarding[]; late: Promise<unknown> }> => {
  const boarded: Boarding[] = [];
  let free = max - 1;
  let alone = 0;
  let isClosed = false;

  const takeNext = async () => {
    if (isClosed || free === 0 || alone >= HANDS) {
      return null;
    }

    free -= 1;

    return takeDue(engine, known, { kinds: KINDS, isAboard: true });
  };

  const board = async (taken: StoredDelivery) => {
    // After a doubt it is a request of its own.
    if (taken.lifecycle.state !== "claimed") {
      free += 1;
      await deliver(engine, taken);

      return;
    }

    const prepared = await prepare(engine, taken);

    if (!isClosed && prepared.ready !== null) {
      boarded.push({ taken, prepared });

      if (!prepared.ready.isBatched) {
        alone += 1;
      }

      return;
    }

    if (prepared.ready !== null) {
      await payForMore(engine, known.channel, 1);
    }

    free += 1;
    await deliverPrepared(engine, { taken, prepared });
  };

  const work = async (start: StoredDelivery | null) => {
    let taken = start ?? (await takeNext());

    while (taken !== null) {
      await board(taken);
      taken = await takeNext();
    }
  };

  const starts = [first, ...Array.from({ length: HANDS - 1 }, () => null)];

  const working = workThrough(starts, HANDS, work);

  let timer: ReturnType<typeof setTimeout> | undefined;

  const closing = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, engine.environment.boarding);
  });

  // If somebody throws, the others still go, and it is heard at the end.
  await Promise.race([Promise.allSettled([working]), closing]);
  clearTimeout(timer);
  isClosed = true;

  return { boarded, late: working };
};
