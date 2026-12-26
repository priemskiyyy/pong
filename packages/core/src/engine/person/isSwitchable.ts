import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";

/** If a person of this kind can switch it off. What is urgent has no switch. */
export const isSwitchable = (
  notification: NotificationImplementation,
  who: string,
) => notification.who === who && notification.kind !== "urgent";
