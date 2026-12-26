import { deliverTogether } from "src/engine/batching/deliverTogether";
import { deliver } from "src/engine/delivering/deliver";
import { takeDue } from "src/engine/delivering/takeDue";
import type { Engine } from "src/types/internal/Engine";
import type { Known } from "src/types/internal/Known";
import type { Started } from "src/types/internal/Started";
import type { Kind } from "src/types/Kind";

/** Takes the next one that is due, and begins to deliver it, together with others if its provider takes many at once. `null` if nothing is due. */
export const startNext = async (
  engine: Engine,
  known: Known,
  kinds: Kind[],
): Promise<Started | null> => {
  const first = await takeDue(engine, known, { kinds });

  if (first === null) {
    return null;
  }

  const { batch = null } = engine.app.channels.get(known.channel) ?? {};

  if (
    batch === null ||
    first.notification.kind === "urgent" ||
    first.lifecycle.state !== "claimed"
  ) {
    return { gathering: null, delivering: deliver(engine, first) };
  }

  const { max } = batch;

  return deliverTogether(engine, known, { first, max });
};
