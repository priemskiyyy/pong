import { getToday } from "src/engine/getToday";
import { readPersonKey } from "src/engine/values/readPersonKey";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { StoredDelivery } from "src/types/StoredDelivery";

export const describeDelivery = (
  app: AppImplementation,
  { channel, notification, person }: StoredDelivery,
) => ({
  channel,
  notification: getToday(app, notification.name),
  to: readPersonKey(person),
});
