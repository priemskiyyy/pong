import { createTestPong } from "@priemskiyyy/pong/testing";
import { people } from "src/examples";
import { served } from "src/server";
import { expect, test } from "vitest";

const about = {
  to: { id: "bob" },
  message: { id: "m1" },
  room: { id: "design" },
};

test("no email for what was read in the app", async () => {
  const { notify, advance, outbox } = createTestPong(served, {
    now: new Date("2026-03-02T11:00:00Z"),
    people,
  });

  await notify.chat.newMessage(about, { tx: "none" });
  await advance("30m");
  await notify.chat.newMessage.seen(about);
  await advance("2h");

  expect(outbox.push).toHaveLength(1);
  expect(outbox.email).toEqual([]);
});
