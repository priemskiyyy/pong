import { finishBatch } from "src/engine/batching/finishBatch";
import { requestBatch } from "src/engine/batching/requestBatch";
import { restate } from "src/engine/batching/restate";
import { writeResults } from "src/engine/batching/writeResults";
import { HANDS } from "src/engine/HANDS";
import { isWaitedFor } from "src/engine/isWaitedFor";
import { learnAbout } from "src/engine/people/learnAbout";
import { workThrough } from "src/engine/values/workThrough";
import type { Engine } from "src/types/internal/Engine";
import type { SealedMembers } from "src/types/internal/SealedMembers";

/** Hands over a sealed batch, and writes down what became of it and of each member. If a member is missing, it is not the same batch any more, and if nobody waits for it, there is no reason to ask again. */
export const runBatch = async (
  engine: Engine,
  { attempt, members }: SealedMembers,
) => {
  const { id, channel, sealed, doubt } = attempt;

  const known = new Set(sealed.answers.map(({ delivery }) => delivery));

  const isWanted = members.some(
    ({ delivery }) => !known.has(delivery.id) && isWaitedFor(delivery),
  );

  const isOpen = isWanted && members.length === sealed.members.length;

  const answered = isOpen
    ? await requestBatch(engine, attempt, members)
    : restate(sealed, { status: "doubt", reason: doubt ?? "crashed" });

  const remembers = engine.app.channels.get(channel)?.remembers ?? null;

  const lifecycle = await writeResults(
    engine,
    attempt,
    answered.map(({ result }) => result),
    isOpen ? remembers : null,
  );

  // Somebody else has it now.
  if (lifecycle === null) {
    return;
  }

  await finishBatch(engine, { id, lifecycle, members });

  await workThrough(
    [...members.entries()],
    HANDS,
    async ([index, { delivery }]) => {
      const learned = answered[index];

      if (learned !== undefined) {
        await learnAbout(engine, delivery, learned);
      }
    },
  );
};
