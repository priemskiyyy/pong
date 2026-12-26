import { gather } from "src/engine/batching/gather";
import { sendTogether } from "src/engine/batching/sendTogether";
import { splitBoarded } from "src/engine/batching/splitBoarded";
import { deliverPrepared } from "src/engine/delivering/deliverPrepared";
import { payForMore } from "src/engine/delivering/payForMore";
import { HANDS } from "src/engine/HANDS";
import { workThrough } from "src/engine/values/workThrough";
import type { Boarding } from "src/types/internal/Boarding";
import type { Engine } from "src/types/internal/Engine";
import type { Known } from "src/types/internal/Known";
import type { Started } from "src/types/internal/Started";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** Several deliveries of one channel, in as few requests as possible. */
export const deliverTogether = (
  engine: Engine,
  known: Known,
  options: { first: StoredDelivery; max: number },
): Started => {
  const gathering = gather(engine, known, options);

  const sendBatch = async (boarded: Boarding[]) => {
    const [only, ...others] = boarded;

    if (only === undefined) {
      return;
    }

    if (others.length === 0) {
      await deliverPrepared(engine, only);

      return;
    }

    await sendTogether(engine, known.channel, boarded);
  };

  const send = async () => {
    const { boarded } = await gathering;
    const [first, ...more] = splitBoarded(boarded, options.max);

    if (first === undefined) {
      return;
    }

    await payForMore(engine, known.channel, more.length);
    await workThrough([first, ...more], HANDS, sendBatch);
  };

  const waitForLate = async () => {
    const { late } = await gathering;

    await late;
  };

  const deliverAll = async () => {
    await workThrough([send, waitForLate], 2, (work) => work());
  };

  return { gathering, delivering: deliverAll() };
};
