import type { SqliteSession } from "src/sqlite/SqliteSession";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoredMessage } from "src/types/StoredMessage";
import type { StoreTransaction } from "src/types/StoreTransaction";

const DELIVERIES = `select delivery.value from delivery, json_each(delivery.value, '$.messages') as member
  where member.value ->> 'id' = $id`;

/** Takes back what a message has besides its key. */
const emptyMessage = (
  { find, write, remove }: SqliteSession,
  message: StoredMessage,
  now: number,
) => {
  const { id, person } = message;

  for (const delivery of find<StoredDelivery>(DELIVERIES, { id })) {
    const messages = delivery.messages.filter((member) => member.id !== id);

    if (messages.length > 0) {
      write("delivery", delivery.id, { ...delivery, messages });
    } else {
      remove("delivery", delivery.id);
    }
  }

  const entries = find<string>(
    "select json_quote(id) as value from entry where value ->> 'message' = $id",
    { id },
  );

  for (const entry of entries) {
    remove("entry", entry);
  }

  write("message", id, { ...message, data: null, group: null, trace: null });
  write("emptied", id, { person, since: now });
};

/** Skips what somebody else has locked. */
export const cleanUp = async (
  session: SqliteSession,
  {
    now,
    messages: before,
    keys,
    max,
  }: Parameters<StoreTransaction["cleanUp"]>[0],
) => {
  const { find, remove, tryLock } = session;

  const isFree = ({ id }: StoredMessage) =>
    tryLock(`message ${id}`) &&
    find<StoredDelivery>(DELIVERIES, { id }).every((delivery) =>
      tryLock(`delivery ${delivery.id}`),
    );

  const over = find<StoredMessage>(
    `select value from message
    where value ->> 'data' is not null and value ->> 'sent' < $before
      and not exists (
        select 1 from entry
        where entry.value ->> 'message' = message.id and entry.value ->> 'at' >= $before
      )
      and not exists (
        select 1 from delivery, json_each(delivery.value, '$.messages') as member
        where member.value ->> 'id' = message.id
          and delivery.value ->> '$.lifecycle.state' <> 'done'
      )
    order by value ->> 'sent', place`,
    { before },
  )
    .filter(isFree)
    .slice(0, max);

  for (const message of over) {
    emptyMessage(session, message, now);
  }

  const forgotten = find<string>(
    "select json_quote(id) as value from emptied where value ->> 'since' < $keys",
    { keys },
  )
    .filter((id) => tryLock(`message ${id}`))
    .slice(0, max);

  for (const id of forgotten) {
    remove("message", id);
    remove("emptied", id);
  }

  const free = find<string>(
    "select json_quote(id) as value from pace where value ->> 'free' < $before",
    { before },
  )
    .filter((name) => tryLock(`pace ${name}`))
    .slice(0, max);

  for (const name of free) {
    remove("pace", name);
  }

  const old = find<string>(
    `select json_quote(id) as value from batch
    where value ->> 'changed' < $before
      and (value ->> '$.lifecycle.state' not in ('open', 'void') or value ->> 'changed' < $keys)
      and not exists (
        select 1 from delivery
        where delivery.value ->> '$.lifecycle.state' in ('sending', 'doubtful')
          and delivery.value ->> '$.lifecycle.request.batch' = batch.id
      )`,
    { before, keys },
  )
    .filter((id) => tryLock(`batch ${id}`))
    .slice(0, max);

  for (const id of old) {
    remove("batch", id);
  }

  return {
    messages: over.length,
    keys: forgotten.length,
    paces: free.length,
    batches: old.length,
  };
};
