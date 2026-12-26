import type { SqliteSession } from "src/sqlite/SqliteSession";
import type { StoreTransaction } from "src/types/StoreTransaction";

export const createPace = ({
  find,
  write,
  lock,
}: SqliteSession): StoreTransaction["pace"] => ({
  read: async (name) => {
    const [free = 0] = find<number>(
      "select value ->> 'free' as value from pace where id = $name",
      { name },
    );

    return { free };
  },
  write: async (pace) => {
    await lock(`pace ${pace.name}`);
    write("pace", pace.name, pace);
  },
});
