import { look } from "src/remote/look";
import type { InboxPage } from "src/types/internal/InboxPage";
import type { Seen } from "src/types/internal/Seen";

/** An inbox after this person has seen something in it, before the server says so. */
export const markSeen = (page: InboxPage, seen: Seen): InboxPage => {
  if (seen.which !== "all") {
    const { id } = seen.which;

    const isNew = page.items.some(
      (item) => item.id === id && item.seen === null,
    );

    if (!isNew) {
      return page;
    }

    return {
      ...page,
      items: page.items.map((item) => {
        if (item.id !== id) {
          return item;
        }

        return look(item);
      }),
      unseen: { count: Math.max(page.unseen.count - 1, 0) },
    };
  }

  const { until } = seen;
  const index = page.items.findIndex(({ id }) => id === until.id);

  if (index < 0) {
    return page;
  }

  const later = page.items.slice(0, index);

  return {
    ...page,
    items: [...later, ...page.items.slice(index).map(look)],
    // Everything that is older has been seen now, also what is not loaded.
    unseen: { count: later.filter((item) => item.seen === null).length },
  };
};
