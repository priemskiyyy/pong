import { isBatched } from "src/engine/batching/isBatched";
import { makeLeaveLink } from "src/engine/delivering/makeLeaveLink";
import { renderMessages } from "src/engine/delivering/renderMessages";
import { getNames } from "src/engine/getNames";
import { getNotification } from "src/engine/getNotification";
import { getVault } from "src/engine/getVault";
import { hashText } from "src/engine/values/hashText";
import type { Asked } from "src/types/internal/Asked";
import type { Body } from "src/types/internal/Body";
import type { Engine } from "src/types/internal/Engine";
import type { Going } from "src/types/internal/Going";
import type { Prepared } from "src/types/internal/Prepared";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** The same for every retry of one request. After a "busy", the content is new, and so is the key. */
const getKey = ({ id, channel, tries }: StoredDelivery) => {
  if (tries === 0) {
    return `${channel}:${id}`;
  }

  return `${channel}:${id}:${tries}`;
};

/** Everything that a provider gets, frozen, for all messages that may go. The newest one speaks for them. */
export const writeRequest = async (
  engine: Engine,
  delivery: StoredDelivery,
  options: {
    name: string;
    going: [Going, ...Going[]];
    asked: Extract<Asked, { status: "go" }>;
    now: number;
  },
): Promise<NonNullable<Prepared["ready"]>> => {
  const { app, environment } = engine;
  const { name, going, asked, now } = options;
  const { person, channel } = delivery;
  const { kind } = getNotification(app, name);

  const unsubscribe =
    kind === "news" ? await makeLeaveLink(engine, delivery, name) : null;

  const { content, page, copy, isSecret, newest } = await renderMessages(app, {
    name,
    channel,
    to: asked.person,
    now,
    going,
    unsubscribe,
  });

  const { group } = newest;

  // The oldest name never changes, so a group stays the same one at the provider.
  const first = getNames(app, name).at(-1) ?? name;

  const body: Body = {
    addresses: asked.addresses,
    content,
    page,
    notification: { name, kind },
    group:
      group === null
        ? null
        : { id: await hashText(`${first} ${person} ${group}`) },
    unsubscribe,
  };

  const plain = JSON.stringify(body);
  const ids = new Set(going.map(({ stored }) => stored.id));

  const expiries = delivery.messages.flatMap(({ id, expires }) => {
    if (!ids.has(id)) {
      return [];
    }

    return [expires];
  });

  const key = getKey(delivery);
  const expires = Math.max(...expiries);

  return {
    isBatched: await isBatched(engine, delivery, { key, expires, body: plain }),
    request: {
      key,
      began: environment.now(),
      expires,
      body: isSecret ? await getVault(app).seal(plain) : plain,
      isSealed: isSecret,
      seats: asked.addresses.length,
      messages: going
        .map(({ stored }) => ({ id: stored.id, trace: stored.trace }))
        .reverse(),
      batch: null,
    },
    copy,
    line: asked.line,
    told: asked.told,
  };
};
