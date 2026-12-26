import { compareRows } from "src/engine/compareRows";
import { getRequest } from "src/engine/getRequest";
import { DeadlockError } from "src/store/DeadlockError";
import type { Session } from "src/store/Session";

/** While it waits for somebody, they can still write something new about this person. By then it has other locks already, so it does not wait for the new ones: if it had to, everything starts again. */
export const forgetPerson = async (
  {
    messages,
    emptied,
    deliveries,
    history,
    preferences,
    tokens,
    paces,
    lock,
    tryLock,
  }: Session,
  person: string,
) => {
  const group = `person ${person}`;

  const listNames = () => [
    ...messages
      .list(group)
      .sort(compareRows)
      .map(({ id }) => `message ${id}`),
    ...deliveries
      .list(group)
      .sort(compareRows)
      .map(({ id }) => `delivery ${id}`),
  ];

  for (const name of listNames()) {
    await lock(name);
  }

  if (!listNames().every(tryLock)) {
    throw new DeadlockError();
  }

  const inBatches = deliveries.list(group).flatMap((delivery) => {
    const batch = getRequest(delivery)?.batch ?? null;

    if (batch === null) {
      return [];
    }

    return [{ delivery: delivery.id, batch }];
  });

  for (const { id } of messages.list(group)) {
    history.clear(`message ${id}`);
  }

  messages.clear(group);
  deliveries.clear(group);
  emptied.clear(group);
  preferences.clear(group);
  tokens.clear(group);
  paces.clear(group);

  return inBatches;
};
