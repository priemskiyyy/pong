import type { Session } from "src/store/Session";
import type { StoreTransaction } from "src/types/StoreTransaction";

export const createPreferences = ({
  preferences,
  lock,
  check,
}: Session): StoreTransaction["preferences"] => ({
  read: async (person) => {
    check();

    return preferences
      .list(`person ${person}`)
      .map(({ name, channel, wanted }) => ({ name, channel, wanted }));
  },
  write: async (preference) => {
    const { person, name, channel } = preference;
    const id = JSON.stringify([person, name, channel]);

    await lock(`preference ${id}`);
    preferences.write(id, preference);
  },
});
