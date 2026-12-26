import { readFileSync } from "node:fs";
import { tables } from "src/db";
import { expect, test } from "vitest";
import { start } from "./world";

const bob = { id: "bob" };
const design = { to: bob, message: { id: "m1" }, room: { id: "design" } };
const sales = { to: bob, message: { id: "m2" }, room: { id: "sales" } };

test("nothing from a muted room, and everything from the others", async () => {
  tables.mutes.push({ userId: "bob", roomId: "design" });

  const { notify, advance, outbox } = start();

  await notify.chat.newMessage(design, { tx: "none" });
  await notify.chat.newMessage(sales, { tx: "none" });
  await advance("2h");

  expect(outbox.push.map(({ content }) => content.title)).toEqual([
    "Ann in Sales",
  ]);
  expect(outbox.inbox).toHaveLength(1);
  expect(outbox.email).toHaveLength(1);
});

test("the email that was already waiting does not go", async () => {
  const { notify, advance, outbox } = start();

  await notify.chat.newMessage(design, { tx: "none" });
  await advance("30m");
  tables.mutes.push({ userId: "bob", roomId: "design" });
  await advance("2h");

  expect(outbox.push).toHaveLength(1);
  expect(outbox.email).toEqual([]);
});

test("somebody else has muted it", async () => {
  tables.mutes.push({ userId: "ann", roomId: "design" });

  const { notify, advance, outbox } = start();

  await notify.chat.newMessage(design, { tx: "none" });
  await advance("2h");

  expect(outbox.email).toHaveLength(1);
});

test("it keeps its name and its data, and the lock file still knows them", async () => {
  const { notifications } = JSON.parse(readFileSync("pong.lock.json", "utf8"));

  expect(notifications["chat.newMessage"].channels).toEqual([
    "email",
    "inbox",
    "push",
  ]);
  expect(notifications["chat.newMessage"].examples).toContainEqual({
    data: { message: { id: "m1" }, room: { id: "design" } },
    secrets: [],
  });
});
