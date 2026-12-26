import { getOutcomes } from "src/engine/getOutcomes";
import { hasFailed } from "src/engine/hasFailed";
import { lockTogether } from "src/engine/lockTogether";
import { recordOutcomes } from "src/engine/settling/recordOutcomes";
import type { Environment } from "src/types/internal/Environment";
import type { Member } from "src/types/internal/Member";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoredEntry } from "src/types/StoredEntry";
import type { StoreTransaction } from "src/types/StoreTransaction";

type Options = { ids: Environment["ids"]; now: number };

/** It is not too late for the ones that were not needed. */
const revive = async (
  transaction: StoreTransaction,
  delivery: StoredDelivery,
  failed: Set<string>,
  { ids, now }: Options,
) => {
  const { channel, messages } = delivery;

  const history = await transaction.history.read(messages.map(({ id }) => id));

  // Whoever got it here by hand in the meantime does not need it a second time.
  const isWanted = ({ id, expires }: Member) => {
    const last = getOutcomes(history, id).get(channel);

    return (
      failed.has(id) &&
      now < expires &&
      last?.status === "skipped" &&
      last.reason === "not-needed"
    );
  };

  const wanted = messages.filter(isWanted);
  const others = messages.filter((message) => !isWanted(message));

  if (wanted.length === 0) {
    return;
  }

  if (others.length > 0) {
    await transaction.deliveries.write({
      ...delivery,
      id: ids.create(),
      messages: others,
    });
  }

  await transaction.deliveries.write({
    ...delivery,
    messages: wanted,
    due: now,
    lifecycle: { state: "pending" },
  });
  await recordOutcomes(
    transaction,
    new Map(wanted.map(({ id }) => [id, { status: "pending", until: now }])),
    { channel, now },
  );
};

/** A channel ended, so those that wait for it look again now. If it failed, this also counts for the ones that were not needed because of it. */
export const tellFollowers = async (
  transaction: StoreTransaction,
  entries: StoredEntry[],
  { channel, ...options }: { channel: string } & Options,
) => {
  const ended = entries.filter(({ outcome }) => outcome.status !== "pending");

  const failed = new Set(
    ended.flatMap(({ message, outcome }) => {
      if (!hasFailed(outcome)) {
        return [];
      }

      return [message];
    }),
  );

  const followers = await lockTogether(
    transaction,
    ended.map(({ message }) => message),
    ({ unless }) => unless === channel,
  );

  for (const follower of followers) {
    const { lifecycle, waits, due } = follower;

    // One that waits for its own time, a pause or its place in a line does not get it any earlier by this.
    if (
      lifecycle.state === "pending" &&
      waits.for === "channel" &&
      due > options.now
    ) {
      await transaction.deliveries.write({ ...follower, due: options.now });
    }

    if (lifecycle.state === "done") {
      await revive(transaction, follower, failed, options);
    }
  }
};
