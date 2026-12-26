import { judgeTiming } from "src/engine/delivering/judgeTiming";
import { hasSameChoice } from "src/engine/people/hasSameChoice";
import { toStableJson } from "src/engine/values/toStableJson";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Prepared } from "src/types/internal/Prepared";
import type { Told } from "src/types/internal/Told";
import type { Verdict } from "src/types/internal/Verdict";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** Two verdicts are the same if they lead to the same thing. When to look again is no difference. */
const describe = (verdict: Verdict | undefined) => {
  if (verdict?.status === "end") {
    return toStableJson(verdict.outcome);
  }

  return verdict?.status;
};

const isToldStillTrue = async (
  app: AppImplementation,
  transaction: StoreTransaction,
  delivery: StoredDelivery,
  { preference, counts }: Told,
) => {
  const { person, channel } = delivery;

  if (!(await hasSameChoice(app, transaction, delivery, preference))) {
    return false;
  }

  for (const { after, count } of counts) {
    const today = await transaction.deliveries.count({
      person,
      channel,
      after,
    });

    if (today !== count) {
      return false;
    }
  }

  return true;
};

/** Is everything still as it was when it was asked? Between that and now somebody may have seen it, switched it off, or another worker may have sent something to the same person. */
export const isStillTrue = async (
  app: AppImplementation,
  transaction: StoreTransaction,
  delivery: StoredDelivery,
  { timing, ready }: Prepared,
  now: number,
) => {
  const { messages } = delivery;

  if (messages.length !== timing.size) {
    return false;
  }

  const history = await transaction.history.read(messages.map(({ id }) => id));

  const isSame = messages.every((message) => {
    const before = timing.get(message.id);

    // It comes from one transaction, so it never appears later.
    if (before?.status === "missing") {
      return true;
    }

    const fresh = judgeTiming(delivery, message, { history, now });

    return describe(fresh) === describe(before);
  });

  if (!isSame) {
    return false;
  }

  return (
    ready === null || isToldStillTrue(app, transaction, delivery, ready.told)
  );
};
