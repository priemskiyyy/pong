import { getNames } from "src/engine/getNames";
import { getNotification } from "src/engine/getNotification";
import { readData } from "src/engine/sending/readData";
import { workThrough } from "src/engine/values/workThrough";
import type { MemoryDatabase } from "src/store/MemoryDatabase";
import type { Engine } from "src/types/internal/Engine";
import type { PlanRequest } from "src/types/internal/PlanRequest";
import type { StoredMessage } from "src/types/StoredMessage";

/** Of an old one only its key is left, and nobody lists those. A limit still counts them, so somebody stands in for each. */
const createForgotten = (
  { count, now }: { count: number; now: number },
  { name, person }: PlanRequest,
): StoredMessage[] =>
  Array.from({ length: Math.max(count, 0) }, (_, index) => ({
    id: `forgotten ${index}`,
    name,
    person,
    key: null,
    data: null,
    group: null,
    sent: now,
    seen: null,
    trace: null,
  }));

/** Everything that can change what happens to one more message for this person: what they got, what waits, and what they chose. */
export const copyPerson = async (
  { app, store, environment }: Pick<Engine, "app" | "store" | "environment">,
  request: PlanRequest,
  database: MemoryDatabase,
) => {
  const { name, person, input } = request;
  const { limit, ...notification } = getNotification(app, name);
  const { key } = await readData(app, { ...notification, limit }, input);
  const now = environment.now();
  const after = limit === null ? now : now - limit.within;
  const names = getNames(app, name);

  const found = await store.transaction(async (transaction) => {
    const messages = await transaction.messages.find({
      names: null,
      person,
      data: {},
    });

    // Of an old one, only its key may be left.
    const same = await transaction.messages.withKey({ names, person, key });
    const all = new Map(messages.map((message) => [message.id, message]));

    if (same !== null && !all.has(same.id)) {
      all.set(same.id, same);
    }

    const ids = [...all.keys()];

    const known = [...all.values()].filter(
      (one) => names.includes(one.name) && one.sent > after,
    );

    const count = await transaction.messages.count({ names, person, after });

    return {
      messages: [
        ...all.values(),
        ...createForgotten({ count: count - known.length, now }, request),
      ],
      deliveries: await transaction.deliveries.withMessages(ids),
      entries: await transaction.history.read(ids),
      choices: await transaction.preferences.read(person),
    };
  });

  await database.transaction(async (transaction) => {
    await workThrough(found.messages, 1, transaction.messages.insert);
    await workThrough(found.deliveries, 1, transaction.deliveries.write);
    await transaction.history.add(found.entries);
    await workThrough(found.choices, 1, (choice) =>
      transaction.preferences.write({ ...choice, person }),
    );
  });
};
