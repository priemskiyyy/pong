import { recordOutcomes } from "src/engine/settling/recordOutcomes";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** Somebody left this line, so whoever is the first one now does not wait any longer than the address needs. */
export const moveUp = async (
  transaction: StoreTransaction,
  line: string,
  now: number,
) => {
  const { deliveries } = transaction;
  const { first: id } = await deliveries.inLine({ line, before: null });

  if (id === null) {
    return;
  }

  // Whoever has it right now sees for themselves that the address is free.
  const [first] = await deliveries.tryLock([id]);

  if (first?.lifecycle.state !== "pending" || first.waits.for !== "line") {
    return;
  }

  const { free } = await transaction.pace.read(line);
  const due = Math.max(free, now);

  if (first.due <= due) {
    return;
  }

  await deliveries.write({ ...first, due });
  await recordOutcomes(
    transaction,
    new Map(
      first.messages.map(({ id }) => [id, { status: "pending", until: due }]),
    ),
    { channel: first.channel, now },
  );
};
