import { getNames } from "src/engine/getNames";
import { getNotification } from "src/engine/getNotification";
import { getToday } from "src/engine/getToday";
import { assertUnreachable } from "src/engine/values/assertUnreachable";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** When it left. If nobody knows that yet: when its provider first heard of it. */
const findDeparture = ({ lifecycle }: StoredDelivery) => {
  if (lifecycle.state === "pending" || lifecycle.state === "claimed") {
    return null;
  }

  if (lifecycle.state === "sending" || lifecycle.state === "doubtful") {
    return lifecycle.request.began;
  }

  if (lifecycle.state === "done") {
    return lifecycle.left;
  }

  return assertUnreachable(lifecycle);
};

/** Something else of the same group left a moment ago, so this one waits for the end of that window. `null` if nothing did. When it was sent, nobody could know: another channel failed since then, or somebody planned an earlier one after it. */
export const findWindowEnd = async (
  app: AppImplementation,
  transaction: StoreTransaction,
  { id, notification, person, channel, group }: StoredDelivery,
  now: number,
) => {
  const name = getToday(app, notification.name);
  const { within } = getNotification(app, name).group ?? { within: null };

  if (group === null || within === null) {
    return null;
  }

  const found = await transaction.deliveries.inGroup({
    names: getNames(app, name),
    person,
    channel,
    group,
    after: now - within,
  });

  const others = found.filter((one) => one.id !== id);

  const last = Math.max(
    ...others.map((one) => findDeparture(one) ?? -Infinity),
  );

  if (last + within <= now) {
    return null;
  }

  return last + within;
};
