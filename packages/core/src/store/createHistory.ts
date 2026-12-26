import type { Session } from "src/store/Session";
import type { StoreTransaction } from "src/types/StoreTransaction";

export const createHistory = ({
  history,
  check,
  takePlace,
}: Session): StoreTransaction["history"] => ({
  add: async (entries) => {
    check();

    for (const entry of entries) {
      history.write(`${takePlace()}`, entry);
    }
  },
  read: async (messages) => {
    check();

    return history.list(...messages.map((id) => `message ${id}`));
  },
});
