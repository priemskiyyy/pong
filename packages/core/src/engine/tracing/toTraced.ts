import { getToday } from "src/engine/getToday";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { StoredRequest } from "src/types/internal/StoredRequest";
import type { TracedRequest } from "src/types/internal/TracedRequest";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** One delivery, as whoever follows it gets to see it. */
export const toTraced = (
  app: Pick<AppImplementation, "renamed">,
  { id, notification }: StoredDelivery,
  { messages, seats }: StoredRequest,
  tries: number,
): TracedRequest["deliveries"][number] => ({
  id,
  notification: {
    name: getToday(app, notification.name),
    kind: notification.kind,
  },
  messages,
  tries,
  seats,
});
