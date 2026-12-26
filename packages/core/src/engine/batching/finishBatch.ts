import { finishMember } from "src/engine/batching/finishMember";
import { getBatchLock } from "src/engine/batching/getBatchLock";
import { HANDS } from "src/engine/HANDS";
import { workThrough } from "src/engine/values/workThrough";
import type { BatchLifecycle } from "src/types/internal/BatchLifecycle";
import type { BatchMember } from "src/types/internal/BatchMember";
import type { Engine } from "src/types/internal/Engine";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** Tells every member what became of its batch. The last one takes the answers with it, in the same transaction, so that they never stay behind: there are hashes of addresses in them. */
export const finishBatch = async (
  engine: Engine,
  {
    id,
    lifecycle,
    members,
  }: {
    id: string;
    lifecycle: Extract<BatchLifecycle, { state: "doubtful" | "answered" }>;
    members: Pick<BatchMember, "delivery" | "request">[];
  },
) => {
  const last = members.at(-1);
  const over = { id, lifecycle };

  const close = async (transaction: StoreTransaction) => {
    if (lifecycle.state !== "answered") {
      return;
    }

    await transaction.lock(getBatchLock(id));
    await transaction.batches.remove(id);
  };

  await workThrough(members.slice(0, -1), HANDS, (member) =>
    finishMember(engine, member, over),
  );

  if (last === undefined) {
    await engine.store.transaction(close);

    return;
  }

  await finishMember(engine, last, over, close);
};
