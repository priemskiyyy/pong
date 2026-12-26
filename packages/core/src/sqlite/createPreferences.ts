import type { SqliteSession } from "src/sqlite/SqliteSession";
import type { Choice } from "src/types/internal/Choice";
import type { StoreTransaction } from "src/types/StoreTransaction";

export const createPreferences = ({
  find,
  write,
  lock,
}: SqliteSession): StoreTransaction["preferences"] => ({
  read: async (person) =>
    find<Choice>(
      `select json_remove(value, '$.person') as value from preference
      where value ->> 'person' = $person`,
      { person },
    ),
  write: async (preference) => {
    const { person, name, channel } = preference;
    const id = JSON.stringify([person, name, channel]);

    await lock(`preference ${id}`);
    write("preference", id, preference);
  },
});
