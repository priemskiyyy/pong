import { openBatch } from "src/engine/batching/openBatch";
import { openMember } from "src/engine/batching/openMember";
import { runBatch } from "src/engine/batching/runBatch";
import { sealBatch } from "src/engine/batching/sealBatch";
import { lookAgain } from "src/engine/delivering/lookAgain";
import { HANDS } from "src/engine/HANDS";
import { announce } from "src/engine/settling/announce";
import { workThrough } from "src/engine/values/workThrough";
import type { Boarding } from "src/types/internal/Boarding";
import type { Engine } from "src/types/internal/Engine";
import type { Prepared } from "src/types/internal/Prepared";

const joinBatch = (prepared: Prepared, batch: string): Prepared => {
  const { ready } = prepared;

  if (ready === null) {
    return prepared;
  }

  return {
    ...prepared,
    ready: { ...ready, request: { ...ready.request, batch } },
  };
};

/** Looks at everybody for the last time, and hands over all that may still go, in one request. */
export const sendTogether = async (
  engine: Engine,
  channel: string,
  boarded: Boarding[],
) => {
  const id = await openBatch(engine);

  const looked = await workThrough(
    boarded,
    HANDS,
    async ({ taken, prepared }) => {
      const { leaving, entries } = await lookAgain(
        engine,
        taken,
        joinBatch(prepared, id),
      );

      const members =
        leaving === null ? [] : await openMember(engine, id, leaving);

      const preference = prepared.ready?.told.preference ?? null;

      return {
        delivery: taken,
        entries,
        candidates: members.map((member) => ({ member, preference })),
      };
    },
  );

  const { sealed, stayed } = await sealBatch(
    engine,
    { id, channel },
    looked.flatMap(({ candidates }) => candidates),
  );

  // Nothing comes between the last look and the provider.
  try {
    if (sealed !== null) {
      await runBatch(engine, sealed);
    }
  } finally {
    for (const { delivery, entries } of [...looked, ...stayed]) {
      announce(engine, delivery, entries);
    }
  }
};
