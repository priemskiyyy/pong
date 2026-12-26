import { isUnsent } from "src/engine/isUnsent";
import { leaveDelivery } from "src/engine/leaveDelivery";
import { listLines } from "src/engine/listLines";
import { lockTogether } from "src/engine/lockTogether";
import { moveUp } from "src/engine/moveUp";
import { planRoute } from "src/engine/sending/planRoute";
import { spread } from "src/engine/sending/spread";
import type { Route } from "src/types/internal/Route";
import type { Sending } from "src/types/internal/Sending";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoredMessage } from "src/types/StoredMessage";

/** The channels that were asked for, and the ones that wait for them. */
const pickWaiting = (waiting: StoredDelivery[], only: string[] | null) => {
  const isPicked = ({ channel, unless }: StoredDelivery): boolean =>
    only === null ||
    only.includes(channel) ||
    waiting.some((other) => other.channel === unless && isPicked(other));

  return waiting.filter(isPicked);
};

/** The way that a delivery takes now. What somebody chose by hand stays chosen, and waits for no other channel. */
const moveRoute = (
  { notification, only }: Sending,
  { channel, unless }: StoredDelivery,
  at: number,
): Route => {
  const plan = planRoute(notification, channel, at);

  if (only === null && (unless !== null || plan.unless === null)) {
    return plan;
  }

  if (only === null || only.includes(channel)) {
    return { channel, unless: null, due: at };
  }

  return { channel, unless, due: at };
};

/** What still waits of this message gets the new time and the new data. */
export const move = async (
  sending: Sending,
  message: StoredMessage,
  at: number,
) => {
  const { transaction, now, isPlanned, only, data, group, trace } = sending;

  if (!isPlanned) {
    return false;
  }

  const locked = await lockTogether(transaction, [message.id], isUnsent);
  const moving = pickWaiting(locked.filter(isUnsent), only);

  if (moving.length === 0) {
    return false;
  }

  for (const delivery of moving) {
    await leaveDelivery(transaction, delivery, new Set([message.id]));
  }

  await transaction.messages.change(message.id, { data, group, trace });

  await spread(sending, {
    ...message,
    at,
    routes: moving.map((delivery) => moveRoute(sending, delivery, at)),
  });

  for (const line of listLines(moving)) {
    await moveUp(transaction, line, now);
  }

  return true;
};
