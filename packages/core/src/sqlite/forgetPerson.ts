import type { SqliteSession } from "src/sqlite/SqliteSession";
import { DeadlockError } from "src/store/DeadlockError";

/** While it waits for somebody, they can still write something new about this person. By then it has other locks already, so it does not wait for the new ones: if it had to, everything starts again. */
export const forgetPerson = async (
  { find, remove, lock, tryLock }: SqliteSession,
  person: string,
) => {
  const list = (table: string) =>
    find<string>(
      `select json_quote(id) as value from ${table} where value ->> 'person' = $person`,
      { person },
    );

  const listNames = () => [
    ...list("message")
      .sort()
      .map((id) => `message ${id}`),
    ...list("delivery")
      .sort()
      .map((id) => `delivery ${id}`),
  ];

  for (const name of listNames()) {
    await lock(name);
  }

  if (!listNames().every(tryLock)) {
    throw new DeadlockError();
  }

  const inBatches = find<{ delivery: string; batch: string }>(
    `select json_object(
      'delivery', id,
      'batch', value ->> '$.lifecycle.request.batch'
    ) as value from delivery
    where value ->> 'person' = $person
      and value ->> '$.lifecycle.request.batch' is not null`,
    { person },
  );

  const entries = find<string>(
    `select json_quote(entry.id) as value from entry
    join message on message.id = entry.value ->> 'message'
    where message.value ->> 'person' = $person`,
    { person },
  );

  for (const id of entries) {
    remove("entry", id);
  }

  for (const table of [
    "message",
    "emptied",
    "delivery",
    "preference",
    "token",
    "pace",
  ]) {
    for (const id of list(table)) {
      remove(table, id);
    }
  }

  return inBatches;
};
