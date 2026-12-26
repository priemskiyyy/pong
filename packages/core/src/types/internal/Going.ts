import type { Values } from "src/types/internal/Values";
import type { StoredMessage } from "src/types/StoredMessage";

/** A message that may go, with everything that its words need. */
export type Going = { stored: StoredMessage; data: Values };
