import { openMember } from "src/engine/batching/openMember";
import { HANDS } from "src/engine/HANDS";
import { workThrough } from "src/engine/values/workThrough";
import type { BatchAttempt } from "src/types/internal/BatchAttempt";
import type { Engine } from "src/types/internal/Engine";

/** The members of a sealed batch that are still there, in their order. */
export const readMembers = async (
  engine: Engine,
  { id, sealed }: Pick<BatchAttempt, "id" | "sealed">,
) => {
  const found = await engine.store.transaction((transaction) =>
    transaction.deliveries.lock(sealed.members),
  );

  const byId = new Map(found.map((delivery) => [delivery.id, delivery]));

  const members = await workThrough(sealed.members, HANDS, async (member) => {
    const delivery = byId.get(member);

    if (delivery === undefined) {
      return [];
    }

    return openMember(engine, id, delivery);
  });

  return members.flat();
};
