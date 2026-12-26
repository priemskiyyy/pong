import { getToday } from "src/engine/getToday";
import type { InboxItem } from "src/types/InboxItem";
import type { Engine } from "src/types/internal/Engine";

const PAGE = 20;

/** One page of the inbox, the newest first. */
export const readInbox = async (
  { app, store }: Engine,
  person: string,
  { before, max = PAGE }: { before?: { id: string }; max?: number },
) => {
  const { items, unseen } = await store.transaction((transaction) =>
    transaction.deliveries.inbox({
      person,
      before: before?.id ?? null,
      max: max + 1,
    }),
  );

  const shown = items.flatMap(({ delivery, seen }): InboxItem[] => {
    const { id, notification, lifecycle, copy } = delivery;

    if (copy === null || lifecycle.state !== "done") {
      return [];
    }

    return [
      {
        id,
        notification: getToday(app, notification.name),
        ...copy,
        sent: new Date(lifecycle.left ?? 0),
        seen: seen === null ? null : new Date(seen),
      },
    ];
  });

  return {
    items: shown.slice(0, max),
    unseen: { count: unseen },
    more: shown.length > max,
  };
};
