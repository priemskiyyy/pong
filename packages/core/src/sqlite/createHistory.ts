import type { SqliteSession } from "src/sqlite/SqliteSession";
import type { StoredEntry } from "src/types/StoredEntry";
import type { StoreTransaction } from "src/types/StoreTransaction";

export const createHistory = ({
  find,
  write,
  takePlace,
}: SqliteSession): StoreTransaction["history"] => ({
  add: async (entries) => {
    for (const entry of entries) {
      write("entry", `${takePlace()}`, entry);
    }
  },
  read: async (messages) =>
    find<StoredEntry>(
      `select value from entry
      where value ->> 'message' in (select value from json_each($messages))
      order by place`,
      { messages: JSON.stringify(messages) },
    ),
});
