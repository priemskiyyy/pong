import type { Taken } from "src/types/internal/Taken";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** What would have left the computer, and how it stood in the store when it left. */
export type Letter = Omit<Taken, "written"> & {
  channel: string;
  delivery: StoredDelivery | null;
};
