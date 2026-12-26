import type { Sending } from "src/types/internal/Sending";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** What a new message of this group has to know on these channels: what left a moment ago, and what still waits, so that it can join. What waits is locked in one go, for all channels, so that nobody waits for somebody who waits for us. */
export const lockGroup = async (
  { transaction, now, names, notification, group }: Sending,
  { person, channels }: { person: string; channels: string[] },
) => {
  if (group === null || notification.group === null) {
    return [];
  }

  const after = now - notification.group.within;
  const found: StoredDelivery[] = [];

  for (const channel of channels) {
    const alike = await transaction.deliveries.inGroup({
      names,
      person,
      channel,
      group,
      after,
    });

    found.push(...alike);
  }

  const waiting = found.flatMap(({ id, lifecycle }) => {
    if (lifecycle.state !== "pending") {
      return [];
    }

    return [id];
  });

  if (waiting.length === 0) {
    return found;
  }

  // A worker can take one of them before we have the lock, and then it does not wait any more.
  const locked = await transaction.deliveries.lock(waiting);

  return [...found.filter(({ id }) => !waiting.includes(id)), ...locked];
};
