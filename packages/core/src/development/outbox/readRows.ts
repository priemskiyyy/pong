import type { Rows } from "src/development/types/Rows";
import type { Engine } from "src/types/internal/Engine";
import type { StoredEntry } from "src/types/StoredEntry";

/** A person reads the page, and nobody reads more than this of what is over. */
const MAX = 500;

const ALL = { names: null, person: null, data: {} };

/** The newest messages, everything that still waits however old it is, and the ones that are asked for. */
export const readRows = (
  { store }: Engine,
  mentioned: string[] = [],
): Promise<Rows> =>
  store.transaction(async (transaction) => {
    const newest = (await transaction.messages.find(ALL)).slice(-MAX);
    const messages = new Map(newest.map((message) => [message.id, message]));

    const older = (await transaction.messages.unfinished(ALL)).filter(
      ({ id }) => !messages.has(id),
    );

    const waiting = await transaction.deliveries.withMessages(
      older.map(({ id }) => id),
    );

    const wanted = new Set(mentioned);

    for (const { lifecycle, messages } of waiting) {
      if (lifecycle.state !== "done") {
        messages.forEach(({ id }) => wanted.add(id));
      }
    }

    for (const message of await transaction.messages.read([...wanted])) {
      messages.set(message.id, message);
    }

    const ids = [...messages.keys()];

    const entries = new Map(
      ids.map((id) => [id, new Map<string, StoredEntry>()]),
    );

    for (const entry of await transaction.history.read(ids)) {
      entries.get(entry.message)?.set(entry.channel, entry);
    }

    return {
      messages,
      deliveries: await transaction.deliveries.withMessages(ids),
      entries,
    };
  });
