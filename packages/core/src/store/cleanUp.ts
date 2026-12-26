import { getRequest } from "src/engine/getRequest";
import type { Session } from "src/store/Session";
import type { BatchLifecycle } from "src/types/internal/BatchLifecycle";
import type { StoredBatch } from "src/types/StoredBatch";
import type { StoredMessage } from "src/types/StoredMessage";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** Somebody can still join these. */
const UNSEALED: BatchLifecycle["state"][] = ["open", "void"];

/** Takes back what a message has besides its key. */
const emptyMessage = (
  { messages, emptied, deliveries, history }: Session,
  message: StoredMessage,
  now: number,
) => {
  const { id, person } = message;
  const group = `message ${id}`;

  for (const delivery of deliveries.list(group)) {
    const left = delivery.messages.filter((member) => member.id !== id);

    if (left.length === 0) {
      deliveries.remove(delivery.id);
    } else {
      deliveries.write(delivery.id, { ...delivery, messages: left });
    }
  }

  history.clear(group);
  messages.write(id, { ...message, data: null, group: null, trace: null });
  emptied.write(id, { message: id, person, since: now });
};

/** Skips what somebody else has locked. */
export const cleanUp = async (
  session: Session,
  {
    now,
    messages: before,
    keys,
    max,
  }: Parameters<StoreTransaction["cleanUp"]>[0],
) => {
  const {
    messages,
    emptied,
    deliveries,
    history,
    paces,
    batches,
    tryLock,
    check,
  } = session;

  check();

  const isOver = ({ id, data, sent }: StoredMessage) =>
    data !== null &&
    sent < before &&
    history.list(`message ${id}`).every(({ at }) => at < before) &&
    deliveries
      .list(`message ${id}`)
      .every(({ lifecycle }) => lifecycle.state === "done");

  const isFree = ({ id }: StoredMessage) =>
    tryLock(`message ${id}`) &&
    deliveries
      .list(`message ${id}`)
      .every((delivery) => tryLock(`delivery ${delivery.id}`));

  const over = messages
    .list("all")
    .filter(isOver)
    .sort((one, other) => one.sent - other.sent)
    .filter(isFree)
    .slice(0, max);

  for (const message of over) {
    emptyMessage(session, message, now);
  }

  const forgotten = emptied
    .list("all")
    .filter(({ since }) => since < keys)
    .filter(({ message }) => tryLock(`message ${message}`))
    .slice(0, max);

  for (const { message } of forgotten) {
    messages.remove(message);
    emptied.remove(message);
  }

  const free = paces
    .list("all")
    .filter((pace) => pace.free < before && tryLock(`pace ${pace.name}`))
    .slice(0, max);

  for (const { name } of free) {
    paces.remove(name);
  }

  const wanted = new Set(
    deliveries
      .list("state sending", "state doubtful")
      .map((delivery) => getRequest(delivery)?.batch),
  );

  const isOld = ({ id, changed, lifecycle }: StoredBatch) =>
    changed < before &&
    (!UNSEALED.includes(lifecycle.state) || changed < keys) &&
    !wanted.has(id);

  const old = batches
    .list("all")
    .filter((batch) => isOld(batch) && tryLock(`batch ${batch.id}`))
    .slice(0, max);

  for (const { id } of old) {
    batches.remove(id);
  }

  return {
    messages: over.length,
    keys: forgotten.length,
    paces: free.length,
    batches: old.length,
  };
};
