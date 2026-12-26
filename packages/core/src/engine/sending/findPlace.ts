import { assertUnreachable } from "src/engine/values/assertUnreachable";
import type { Sending } from "src/types/internal/Sending";
import type { StoredDelivery } from "src/types/StoredDelivery";

type Waiting = {
  channel: string;
  unless: string | null;
  at: number;
  due: number;
};

type Place = { due: number; joined: StoredDelivery | null };

/** When it left, or when it will. What is on its way counts as leaving right now, and `null` never left. */
const getLeft = ({ lifecycle, due }: StoredDelivery, now: number) => {
  if (lifecycle.state === "pending") {
    return Math.max(due, now);
  }

  if (lifecycle.state === "done") {
    return lifecycle.left;
  }

  if (
    lifecycle.state === "claimed" ||
    lifecycle.state === "sending" ||
    lifecycle.state === "doubtful"
  ) {
    return now;
  }

  return assertUnreachable(lifecycle);
};

/** Where a message goes among the others of its group. The first one leaves at once, and those right after it are collected and leave together. One that is planned for later holds back none that is not, and none leaves before its own time. */
export const findPlace = (
  { now, notification }: Sending,
  others: StoredDelivery[],
  { channel, unless, at, due }: Waiting,
): Place => {
  if (notification.group === null) {
    return { due, joined: null };
  }

  const { within } = notification.group;
  const start = Math.max(at, now);
  const alike = others.filter((one) => one.channel === channel);

  const before = alike.flatMap((one) => {
    const left = getLeft(one, now);

    // What still waits by then is no reason to wait, but maybe one to join.
    if (left === null || (one.lifecycle.state === "pending" && left >= start)) {
      return [];
    }

    return [left];
  });

  const last = Math.max(...before);
  const collected = last > start - within ? Math.max(due, last + within) : due;

  const joined = alike.find((one) => {
    const left = getLeft(one, now);

    if (
      left === null ||
      one.lifecycle.state !== "pending" ||
      one.unless !== unless
    ) {
      return false;
    }

    return left >= start && (one.start <= start || left <= collected);
  });

  return { due: collected, joined: joined ?? null };
};
