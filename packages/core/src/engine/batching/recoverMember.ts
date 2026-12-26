import { getBatchLock } from "src/engine/batching/getBatchLock";
import { judgeBatch } from "src/engine/batching/judgeBatch";
import { settleMember } from "src/engine/batching/settleMember";
import { settle } from "src/engine/settling/settle";
import { assertUnreachable } from "src/engine/values/assertUnreachable";
import type { Change } from "src/types/internal/Change";
import type { Result } from "src/types/internal/Result";
import type { StoredRequest } from "src/types/internal/StoredRequest";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** The worker of one member of a batch is dead. The batch says how far it came. */
export const recoverMember = async (
  transaction: StoreTransaction,
  delivery: StoredDelivery,
  {
    id,
    request,
    remembers,
    now,
  }: {
    id: string;
    request: StoredRequest;
    /** `undefined` if only a newer version knows the channel. */
    remembers: number | null | undefined;
    now: number;
  },
): Promise<Change> => {
  await transaction.lock(getBatchLock(id));

  const batch = await transaction.batches.read(id);

  // It certainly did not go out, so it waits like after a "busy".
  const startAgain = () =>
    settle(
      delivery,
      { request, doubt: null },
      { status: "busy", after: null },
      { remembers: null, now },
    );

  // Nobody knows any more if it went out, and that is no reason to send it again.
  if (batch === null) {
    return settleMember(delivery, request, null, now);
  }

  const { lifecycle } = batch;

  if (lifecycle.state === "open") {
    await transaction.batches.write({
      id,
      changed: now,
      lifecycle: { state: "void" },
    });

    return startAgain();
  }

  if (lifecycle.state === "void") {
    return startAgain();
  }

  if (lifecycle.state === "doubtful" || lifecycle.state === "answered") {
    return settleMember(delivery, request, lifecycle, now);
  }

  if (lifecycle.state !== "sending") {
    return assertUnreachable(lifecycle);
  }

  const { sealed, lease, doubt } = lifecycle;

  const wait = (due: number) =>
    settleMember(
      delivery,
      request,
      { state: "doubtful", sealed, due, doubt: "crashed" },
      now,
    );

  // Somebody else asks right now, and tells every member.
  if (now < lease.until) {
    return wait(lease.until);
  }

  if (remembers === undefined) {
    return wait(now);
  }

  const judged = judgeBatch(
    { sealed, doubt },
    sealed.members.map((): Result => ({ status: "doubt", reason: "crashed" })),
    { remembers, now },
  );

  await transaction.batches.write({ id, changed: now, lifecycle: judged });

  return settleMember(delivery, request, judged, now);
};
