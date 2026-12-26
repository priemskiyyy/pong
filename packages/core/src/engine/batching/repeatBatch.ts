import { claimBatch } from "src/engine/batching/claimBatch";
import { finishMember } from "src/engine/batching/finishMember";
import { finishRest } from "src/engine/batching/finishRest";
import { readMembers } from "src/engine/batching/readMembers";
import { runBatch } from "src/engine/batching/runBatch";
import type { Engine } from "src/types/internal/Engine";
import type { StoredRequest } from "src/types/internal/StoredRequest";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** One of a batch is due again after a doubt. Whoever is the first repeats the whole batch, exactly as it was, and the others hear what became of it. */
export const repeatBatch = async (
  engine: Engine,
  taken: StoredDelivery,
  { id, request }: { id: string; request: StoredRequest },
) => {
  const claimed = await claimBatch(engine, id);

  if (claimed.status === "taken") {
    return;
  }

  if (claimed.status === "unknown") {
    const member = { delivery: taken, request };

    await finishMember(engine, member, { id, lifecycle: null });

    return;
  }

  if (claimed.status === "over") {
    await finishRest(engine, id);

    return;
  }

  const attempt = { ...claimed.attempt, id, channel: taken.channel };
  const members = await readMembers(engine, attempt);

  await runBatch(engine, { attempt, members });
};
