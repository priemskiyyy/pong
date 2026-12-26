import { isNewAgain } from "src/engine/sending/isNewAgain";
import { move } from "src/engine/sending/move";
import { planRoute } from "src/engine/sending/planRoute";
import { resend } from "src/engine/sending/resend";
import { spread } from "src/engine/sending/spread";
import type { Sending } from "src/types/internal/Sending";
import type { Queued } from "src/types/Queued";

const isLimited = async (sending: Sending, person: string) => {
  const { transaction, now, names, notification } = sending;

  if (notification.limit === null) {
    return false;
  }

  const { max, within } = notification.limit;

  const count = await transaction.messages.count({
    names,
    person,
    after: now - within,
  });

  return count >= max;
};

export const sendToPerson = async (
  sending: Sending,
  { person, at }: { person: string; at: number },
): Promise<Queued> => {
  const { transaction, now, names, notification, key, data, group, trace } =
    sending;

  const same = await transaction.messages.withKey({ names, person, key });

  if (same !== null && !(await isNewAgain(sending, same))) {
    const { id } = same;
    const isMoved = await move(sending, same, at);

    if (await resend(sending, same, at)) {
      return { status: "queued", id };
    }

    if (isMoved) {
      return { status: "moved", id };
    }

    return { status: "duplicate", id };
  }

  if (await isLimited(sending, person)) {
    return { status: "limited" };
  }

  if (same !== null) {
    await transaction.messages.change(same.id, { key: null });
  }

  const id = sending.ids.create();

  const routes =
    sending.only?.map((channel) => ({ channel, unless: null, due: at })) ??
    [...notification.channels.keys()].map((channel) =>
      planRoute(notification, channel, at),
    );

  await spread(sending, { id, person, at, routes });
  // The last thing, because a delivery without its message goes nowhere. An app that commits too early sends all of it, or nothing.
  await transaction.messages.insert({
    id,
    name: names[0],
    person,
    key,
    data,
    group,
    sent: now,
    seen: null,
    trace,
  });

  return { status: "queued", id };
};
