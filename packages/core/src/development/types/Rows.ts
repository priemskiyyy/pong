import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoredEntry } from "src/types/StoredEntry";
import type { StoredMessage } from "src/types/StoredMessage";

/** What the store knows about the newest messages. */
export type Rows = {
  messages: Map<string, StoredMessage>;
  deliveries: StoredDelivery[];
  /** How a message stands now, on each channel that it was tried on. */
  entries: Map<string, Map<string, StoredEntry>>;
};
