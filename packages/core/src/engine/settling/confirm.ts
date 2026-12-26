import { isUnanswered } from "src/engine/asking/isUnanswered";
import { getOutcomes } from "src/engine/getOutcomes";
import { lockTogether } from "src/engine/lockTogether";
import { lockPerson } from "src/engine/people/lockPerson";
import { tellDead } from "src/engine/people/tellDead";
import { writeComplaint } from "src/engine/people/writeComplaint";
import { announce } from "src/engine/settling/announce";
import { hearReceipt } from "src/engine/settling/hearReceipt";
import { isComplaint } from "src/engine/settling/isComplaint";
import { isNewestTry } from "src/engine/settling/isNewestTry";
import { isUnwanted } from "src/engine/settling/isUnwanted";
import { judgeReceipts } from "src/engine/settling/judgeReceipts";
import { recordOutcomes } from "src/engine/settling/recordOutcomes";
import { tellFollowers } from "src/engine/settling/tellFollowers";
import type { Confirmation } from "src/types/Confirmation";
import type { Change } from "src/types/internal/Change";
import type { EndedOutcome } from "src/types/internal/EndedOutcome";
import type { Engine } from "src/types/internal/Engine";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** The delivery that a provider talks about, with everything locked that has to hear of it. `null` if nobody knows it, or if somebody forgot the person while this waited. */
const lockConfirmed = async (
  transaction: StoreTransaction,
  {
    hasComplained,
    ...which
  }: { channel: string; receipt: string; hasComplained: boolean },
) => {
  const known = await transaction.deliveries.withReceipt(which);

  if (known === null) {
    return null;
  }

  if (hasComplained) {
    await lockPerson(transaction, known.person);
  }

  await lockTogether(
    transaction,
    known.messages.map((message) => message.id),
  );

  return transaction.deliveries.withReceipt(which);
};

/** What a provider tells us later. It can come twice, in any order, and before the answer of the request. `null`: it will never say more. */
export const confirm = async (
  engine: Engine,
  channel: string,
  { id }: { id: string },
  confirmation: Confirmation | null,
): Promise<{ status: "recorded" } | { status: "unknown-message" }> => {
  const { app, store, environment } = engine;

  const hasComplained = isComplaint(confirmation?.status ?? null);

  const found = await store.transaction(async (transaction) => {
    const known = await lockConfirmed(transaction, {
      channel,
      receipt: id,
      hasComplained,
    });

    if (known?.lifecycle.state !== "done") {
      return null;
    }

    const now = environment.now();
    const messages = known.messages.map((message) => message.id);

    const { lifecycle } = known;

    // The same complaint again says nothing new, and the person may want it again by now.
    const isRepeated = lifecycle.receipts.some(
      (receipt) => receipt.id === id && isComplaint(receipt.said),
    );

    const receipts = hearReceipt(lifecycle.receipts, id, confirmation);

    if (hasComplained && !isRepeated && isUnwanted(receipts)) {
      await writeComplaint(app, transaction, known);
    }

    const asks = receipts.some(isUnanswered) ? lifecycle.asks : null;

    await transaction.deliveries.write({
      ...known,
      lifecycle: { ...lifecycle, receipts, asks },
    });

    const history = await transaction.history.read(messages);
    const outcome = judgeReceipts(receipts);

    const news: Change["outcomes"] = new Map(
      messages.flatMap((message): [string, EndedOutcome][] => {
        if (!isNewestTry(history, { message, channel, receipts })) {
          return [];
        }

        const last = getOutcomes(history, message).get(channel);

        // It arrived on another phone before.
        if (last?.status === "delivered" && outcome.status === "delivered") {
          return [];
        }

        return [[message, outcome]];
      }),
    );

    const entries = await recordOutcomes(transaction, news, { channel, now });

    await tellFollowers(transaction, entries, {
      channel,
      ids: environment.ids,
      now,
    });

    return { delivery: known, entries, receipts };
  });

  if (found === null) {
    return { status: "unknown-message" };
  }

  const { delivery, entries, receipts } = found;

  announce(engine, delivery, entries);

  if (confirmation?.status === "address-gone") {
    const dead = receipts.filter((receipt) => receipt.id === id);

    await tellDead(
      engine,
      delivery,
      dead.map(({ address }) => address),
    );
  }

  return { status: "recorded" };
};
