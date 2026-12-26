import { getToday } from "src/engine/getToday";
import { writePreference } from "src/engine/people/writePreference";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** They want no more of this notification on this channel. Whoever calls this has locked the person before everything else. */
export const writeComplaint = (
  app: AppImplementation,
  transaction: StoreTransaction,
  { person, notification, channel }: StoredDelivery,
) =>
  writePreference(transaction, {
    person,
    name: getToday(app, notification.name),
    channel,
    wanted: false,
  });
