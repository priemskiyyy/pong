import type { InboxItem } from "@priemskiyyy/pong";

/** One that has been seen by now, whenever that was. */
export const look = (item: InboxItem): InboxItem => ({
  ...item,
  seen: item.seen ?? new Date(),
});
