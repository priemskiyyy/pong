import { getBatchLock } from "src/engine/batching/getBatchLock";
import { compareTexts } from "src/engine/compareTexts";
import { getLease } from "src/engine/getLease";
import { getLeaveLock } from "src/engine/getLeaveLock";
import { hasSameChoice } from "src/engine/people/hasSameChoice";
import { lockWithFollowers } from "src/engine/settling/lockWithFollowers";
import { settle } from "src/engine/settling/settle";
import { writeChange } from "src/engine/settling/writeChange";
import type { BatchMember } from "src/types/internal/BatchMember";
import type { Candidate } from "src/types/internal/Candidate";
import type { Engine } from "src/types/internal/Engine";
import type { Result } from "src/types/internal/Result";
import type { SealedMembers } from "src/types/internal/SealedMembers";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoredEntry } from "src/types/StoredEntry";

type Sealing = {
  /** `null` if nobody is left, or if somebody found the batch open and too old, and sends its members on their own. */
  sealed: SealedMembers | null;
  /** What became of those that stay behind. */
  stayed: { delivery: StoredDelivery; entries: StoredEntry[] }[];
};

const NOTHING: Sealing = { sealed: null, stayed: [] };

/** It was never sent. One that this server cannot open waits like after a "busy", and one that changed is asked everything again right away. */
const toResult = ({ body }: BatchMember): Result => ({
  status: "busy",
  after: body === null ? null : 0,
});

/** Writes down who is in the batch, right before it goes out. This is the last look for all of them together: whoever was forgotten, switched it off, or saw or cancelled a part of it while others were looked at, is not in it. */
export const sealBatch = async (
  { app, store, environment }: Engine,
  { id, channel }: { id: string; channel: string },
  candidates: Candidate[],
): Promise<Sealing> =>
  store.transaction(async (transaction) => {
    const found = await lockWithFollowers(
      transaction,
      candidates.map(({ member }) => member.delivery),
    );

    const doors = new Set(found.map(getLeaveLock));

    for (const door of [...doors].sort(compareTexts)) {
      await transaction.lock(door);
    }

    await transaction.lock(getBatchLock(id));

    const batch = await transaction.batches.read(id);

    if (batch?.lifecycle.state !== "open") {
      return NOTHING;
    }

    const now = environment.now();
    const members: BatchMember[] = [];
    const stayed: Sealing["stayed"] = [];

    for (const { member, preference } of candidates) {
      const delivery = found.find((one) => one.id === member.delivery.id);

      if (delivery === undefined) {
        continue;
      }

      const isWhole = delivery.messages.every(
        ({ stopped }) => stopped === null,
      );

      if (
        member.body !== null &&
        isWhole &&
        (await hasSameChoice(app, transaction, delivery, preference))
      ) {
        members.push({ ...member, delivery });
        continue;
      }

      const change = settle(
        delivery,
        { request: member.request, doubt: null },
        toResult(member),
        { remembers: null, now },
      );

      const entries = await writeChange(transaction, delivery, change, {
        ids: environment.ids,
        now,
      });

      stayed.push({ delivery, entries });
    }

    if (members.length === 0) {
      await transaction.batches.remove(id);

      return { sealed: null, stayed };
    }

    const attempt = {
      sealed: {
        members: members.map(({ delivery }) => delivery.id),
        answers: [],
        began: now,
        expires: Math.min(...members.map(({ request }) => request.expires)),
        tries: 0,
      },
      lease: getLease(environment, { now, work: "send" }),
      doubt: null,
    };

    await transaction.batches.write({
      id,
      changed: now,
      lifecycle: { state: "sending", ...attempt },
    });

    return {
      sealed: { attempt: { ...attempt, id, channel }, members },
      stayed,
    };
  });
