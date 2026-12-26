import type { JsonObject } from "src/types/internal/JsonObject";
import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** One call of `notify`, inside its transaction. The same for every person it goes to. */
export type Sending = {
  transaction: StoreTransaction;
  ids: { create: () => string };
  now: number;
  notification: NotificationImplementation;
  /** The name of today first, and then the ones it had before. */
  names: [string, ...string[]];
  data: JsonObject;
  key: string;
  group: string | null;
  /** The channels that were chosen by hand. */
  only: string[] | null;
  isPlanned: boolean;
  /** Where the code is that sends. */
  trace: string | null;
};
