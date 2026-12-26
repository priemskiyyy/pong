import { replaceGo } from "src/engine/delivering/replaceGo";
import { waitUntil } from "src/engine/delivering/waitUntil";
import { getNames } from "src/engine/getNames";
import { getToday } from "src/engine/getToday";
import { applyVerdicts } from "src/engine/settling/applyVerdicts";
import { recordOutcomes } from "src/engine/settling/recordOutcomes";
import { writeChange } from "src/engine/settling/writeChange";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Environment } from "src/types/internal/Environment";
import type { Lease } from "src/types/internal/Lease";
import type { Member } from "src/types/internal/Member";
import type { Prepared } from "src/types/internal/Prepared";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoreTransaction } from "src/types/StoreTransaction";

type Window = { end: number; now: number };

/** A window stops the clock: nothing gets useless by waiting for its end. */
const extend = (message: Member, duration: number): Member => ({
  ...message,
  expires: message.expires + duration,
});

/** Everything that would leave before the end of this window leaves together at the end. */
const gather = async (
  app: AppImplementation,
  transaction: StoreTransaction,
  { notification, person, channel, group, unless }: StoredDelivery,
  { end, now }: Window,
) => {
  const { deliveries } = transaction;

  const isEarly = (one: StoredDelivery) =>
    one.lifecycle.state === "pending" &&
    one.waits.for !== "line" &&
    one.unless === unless &&
    one.due <= end;

  if (group === null) {
    return;
  }

  const found = await deliveries.inGroup({
    names: getNames(app, getToday(app, notification.name)),
    person,
    channel,
    group,
    after: now,
  });

  const early = found.filter(isEarly);
  const locked = await deliveries.tryLock(early.map(({ id }) => id));
  const [first, ...others] = locked.filter(isEarly);

  if (first === undefined || others.length === 0) {
    return;
  }

  const messages = [first, ...others].flatMap((one) =>
    one.messages.map((message) =>
      extend(message, end - Math.max(one.due, now)),
    ),
  );

  await deliveries.write({
    ...first,
    due: end,
    waits: { for: "time" },
    messages,
  });

  for (const { id } of others) {
    await deliveries.remove(id);
  }

  await recordOutcomes(
    transaction,
    new Map(messages.map(({ id }) => [id, { status: "pending", until: end }])),
    { channel, now },
  );
};

/** Nobody goes before the end of the window. */
export const waitForWindow = async (
  app: AppImplementation,
  transaction: StoreTransaction,
  { delivery, prepared }: { delivery: StoredDelivery; prepared: Prepared },
  options: Window & { ids: Environment["ids"]; lease: Lease },
) => {
  const { end, now, ids, lease } = options;
  const { verdicts } = prepared;

  // Only those that the window holds up. Another one may wait for something else.
  const messages = delivery.messages.map((message) => {
    if (verdicts.get(message.id)?.status === "go") {
      return extend(message, end - now);
    }

    return message;
  });

  const change = applyVerdicts(
    { ...delivery, messages },
    {
      ...prepared,
      verdicts: replaceGo(verdicts, () => waitUntil(end)),
      ready: null,
    },
    { ids, lease },
  );

  const entries = await writeChange(transaction, delivery, change, {
    ids,
    now,
  });

  await gather(app, transaction, delivery, { end, now });

  return entries;
};
