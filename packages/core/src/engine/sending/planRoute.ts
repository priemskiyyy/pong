import { getStart } from "src/engine/sending/getStart";
import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";
import type { Route } from "src/types/internal/Route";

/** The way that the notification has planned for a channel. */
export const planRoute = (
  { channels }: NotificationImplementation,
  channel: string,
  at: number,
): Route => ({
  channel,
  unless: channels.get(channel)?.unless ?? null,
  due: getStart(channels, channel, at),
});
