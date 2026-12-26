import { tables } from "src/db";
import { tellAtTheDoor } from "src/parcels";
import { expect, test } from "vitest";
import { start } from "./world";

const bob = { id: "bob" };
const parcel = { id: "p1" };

const count = ({ push, sms, email }) => [push.length, sms.length, email.length];

test("a push, and nothing else", async () => {
  const { notify, advance, outbox } = start();

  await tellAtTheDoor(notify, { to: bob, parcel });
  await advance("30m");

  expect(count(outbox)).toEqual([1, 0, 0]);
  expect(outbox.push[0]?.content.title).toBe("Your parcel is here");
});

test("without a phone that has the app: a text message", async () => {
  tables.users[0].pushToken = null;

  const { notify, advance, outbox } = start();

  await tellAtTheDoor(notify, { to: bob, parcel });
  await advance("30m");

  expect(count(outbox)).toEqual([0, 1, 0]);
});

test("the push service says no, and so does the other one: an email", async () => {
  const { notify, next, advance, outbox } = start();

  next.push("refused");
  next.sms("refused");
  await tellAtTheDoor(notify, { to: bob, parcel });
  await advance("4m");

  expect(outbox.email).toHaveLength(1);
});

test("no push and no phone: an email", async () => {
  tables.users[0].pushToken = null;
  tables.users[0].phone = null;

  const { notify, advance, outbox } = start();

  await tellAtTheDoor(notify, { to: bob, parcel });
  await advance("4m");

  expect(count(outbox)).toEqual([0, 0, 1]);
});

test("at night, at once, and also for somebody who has switched off all push", async () => {
  const { notify, person, advance, outbox } = start({
    now: "2026-03-02T01:00:00Z",
  });

  await person({ user: bob }).prefer({ push: false, sms: false, email: false });
  await tellAtTheDoor(notify, { to: bob, parcel });
  await advance("1m");

  expect(count(outbox)).toEqual([1, 0, 0]);
});

test("after five minutes it is worthless", async () => {
  const { notify, next, advance, outbox } = start();

  // The push service has no time for seven and a half minutes.
  for (let request = 0; request < 4; request += 1) {
    next.push("busy");
  }

  await tellAtTheDoor(notify, { to: bob, parcel });
  await advance("1d");

  expect(count(outbox)).toEqual([0, 0, 0]);
});
