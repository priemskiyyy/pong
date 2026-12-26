import type { InboxItem } from "@priemskiyyy/pong";
import { look } from "src/remote/look";
import type { InboxPage } from "src/types/internal/InboxPage";

const countUnseen = (items: InboxItem[]) =>
  items.filter(({ seen }) => seen === null).length;

/** The newest part of an inbox, and below it whatever older part is there already. */
export const joinPages = (
  known: InboxPage | null,
  newest: InboxPage,
): InboxPage => {
  const last = newest.items.at(-1);

  if (known === null || last === undefined || !newest.more) {
    return newest;
  }

  const index = known.items.findIndex(({ id }) => id === last.id);
  const older = index < 0 ? [] : known.items.slice(index + 1);

  if (older.length === 0) {
    return newest;
  }

  const left = newest.unseen.count - countUnseen(newest.items);

  if (left <= 0) {
    return {
      ...newest,
      items: [...newest.items, ...older.map(look)],
      more: known.more,
    };
  }

  // Some of the older ones were seen somewhere else. Nobody knows which, so they are asked for again.
  if (countUnseen(older) > left) {
    return newest;
  }

  return { ...newest, items: [...newest.items, ...older], more: known.more };
};
