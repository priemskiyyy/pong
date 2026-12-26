import type { InboxItem } from "@priemskiyyy/pong";
import { isList } from "src/remote/isList";
import { isRecord } from "src/remote/isRecord";
import type { InboxPage } from "src/types/internal/InboxPage";

const readDate = (value: unknown) => {
  if (typeof value !== "string") {
    return null;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date;
};

const readItem = (value: unknown): InboxItem | null => {
  if (!isRecord(value)) {
    return null;
  }

  const { id, notification, title, text, link } = value;
  const sent = readDate(value.sent);
  const seen = readDate(value.seen);

  if (
    typeof id !== "string" ||
    typeof notification !== "string" ||
    typeof title !== "string" ||
    typeof text !== "string" ||
    typeof link !== "string" ||
    sent === null ||
    (seen === null && value.seen !== null)
  ) {
    return null;
  }

  return { id, notification, title, text, link, sent, seen };
};

/** `null` if this is not a page of an inbox. */
export const readInboxPage = (value: unknown): InboxPage | null => {
  if (
    !isRecord(value) ||
    typeof value.person !== "string" ||
    typeof value.more !== "boolean" ||
    !isList(value.items) ||
    !isRecord(value.unseen) ||
    typeof value.unseen.count !== "number"
  ) {
    return null;
  }

  const items: InboxItem[] = [];

  for (const one of value.items) {
    const item = readItem(one);

    if (item === null) {
      return null;
    }

    items.push(item);
  }

  return {
    person: value.person,
    items,
    unseen: { count: value.unseen.count },
    more: value.more,
  };
};
