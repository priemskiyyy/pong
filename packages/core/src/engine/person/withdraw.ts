import { isUnsent } from "src/engine/isUnsent";
import { leaveDelivery } from "src/engine/leaveDelivery";
import { listLines } from "src/engine/listLines";
import { lockTogether } from "src/engine/lockTogether";
import { moveUp } from "src/engine/moveUp";
import { recordOutcomes } from "src/engine/settling/recordOutcomes";
import type { Change } from "src/types/internal/Change";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoredEntry } from "src/types/StoredEntry";
import type { StoreTransaction } from "src/types/StoreTransaction";

type Withdrawn = { delivery: StoredDelivery; entries: StoredEntry[] };

/** Takes messages out of every delivery that has not left. What is on its way right now cannot be stopped, but it is not sent a second time, except together with a batch that others still wait for. */
export const withdraw = async (
  transaction: StoreTransaction,
  { ids, by, now }: { ids: string[]; by: "seen" | "cancelled"; now: number },
) => {
  const leaving = new Set(ids);
  const locked = await lockTogether(transaction, ids);
  const withdrawn: Withdrawn[] = [];

  for (const delivery of locked) {
    const { lifecycle, channel, messages } = delivery;
    const mine = messages.filter(({ id }) => leaving.has(id));

    const record = async (outcomes: Change["outcomes"]) => {
      const entries = await recordOutcomes(transaction, outcomes, {
        channel,
        now,
      });

      withdrawn.push({ delivery, entries });
    };

    // It was not needed, and now no bounce can wake it any more.
    if (lifecycle.state === "done" && lifecycle.left === null) {
      await leaveDelivery(transaction, delivery, leaving);
    }

    if (lifecycle.state === "done") {
      continue;
    }

    if (isUnsent(delivery)) {
      await leaveDelivery(transaction, delivery, leaving);
      await record(
        new Map(mine.map(({ id }) => [id, { status: "dropped", by }])),
      );
      continue;
    }

    const stopped = messages.map((message) => {
      if (!leaving.has(message.id)) {
        return message;
      }

      return { ...message, stopped: message.stopped ?? by };
    });

    // The others of a batch can only be asked about again together with this one.
    if (
      lifecycle.state !== "doubtful" ||
      lifecycle.request.batch !== null ||
      stopped.some((message) => message.stopped === null)
    ) {
      await transaction.deliveries.write({ ...delivery, messages: stopped });
      continue;
    }

    await transaction.deliveries.write({
      ...delivery,
      messages: stopped,
      lifecycle: { state: "done", left: now, receipts: [], asks: null },
    });
    await record(
      new Map(
        messages.map(({ id }) => [
          id,
          { status: "indeterminate", reason: lifecycle.doubt },
        ]),
      ),
    );
  }

  for (const line of listLines(locked.filter(isUnsent))) {
    await moveUp(transaction, line, now);
  }

  return withdrawn;
};
