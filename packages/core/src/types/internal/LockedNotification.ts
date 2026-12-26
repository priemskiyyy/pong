import type { LockedExample } from "src/types/internal/LockedExample";
import type { Kind } from "src/types/Kind";

/** A notification as messages that wait know it. */
export type LockedNotification = {
  kind: Kind;
  to: string;
  channels: string[];
  /** The names it had before. */
  formerly: string[];
  /** One for each shape that its data ever had. */
  examples: LockedExample[];
};
