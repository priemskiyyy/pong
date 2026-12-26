import type { Session } from "src/store/Session";
import type { StoreTransaction } from "src/types/StoreTransaction";

export const createPace = ({
  paces,
  lock,
  check,
}: Session): StoreTransaction["pace"] => ({
  read: async (name) => {
    check();

    return { free: paces.read(name)?.free ?? 0 };
  },
  write: async (pace) => {
    await lock(`pace ${pace.name}`);
    paces.write(pace.name, pace);
  },
});
