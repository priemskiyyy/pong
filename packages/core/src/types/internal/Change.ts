import type { StoredOutcome } from "src/types/internal/StoredOutcome";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** What becomes of a delivery. The outcomes go into the history of each message. */
export type Change = {
  /** Those that stay or are new. The one with the old id takes its place, and without one it is gone. */
  deliveries: StoredDelivery[];
  outcomes: Map<string, StoredOutcome>;
};
