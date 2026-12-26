import type { InboxItem } from "@priemskiyyy/pong";
import { markSeen } from "src/remote/markSeen";
import { expect, test } from "vitest";

const sent = new Date("2026-12-23T12:00:00Z");

const listItems = (...ids: string[]): InboxItem[] =>
  ids.map((id) => ({
    id,
    notification: "chat.newMessage",
    title: id,
    text: "",
    link: "",
    sent,
    seen: null,
  }));

const page = {
  person: "bob",
  items: listItems("four", "three", "two", "one"),
  unseen: { count: 30 },
  more: true,
};

const listNew = ({ items }: { items: InboxItem[] }) =>
  items.flatMap(({ id, seen }) => {
    if (seen !== null) {
      return [];
    }

    return [id];
  });

test("one, and only once", () => {
  const once = markSeen(page, { which: { id: "three" } });
  const twice = markSeen(once, { which: { id: "three" } });

  expect(listNew(once)).toEqual(["four", "two", "one"]);
  expect(once.unseen.count).toBe(29);
  expect(twice).toBe(once);
});

test("everything up to the newest that was on the screen, and nothing that came since", () => {
  const next = markSeen(page, { which: "all", until: { id: "three" } });

  expect(listNew(next)).toEqual(["four"]);
  expect(next.unseen.count).toBe(1);
});

test("what is not there any more changes nothing", () => {
  expect(markSeen(page, { which: { id: "zero" } })).toBe(page);
  expect(markSeen(page, { which: "all", until: { id: "zero" } })).toBe(page);
});
