import {
  ann,
  bob,
  design,
  eve,
  none,
  planned,
  toMessage,
} from "src/laws/people.fixture";
import { startGuestbook } from "src/laws/planning.fixture";
import { start } from "src/laws/start.fixture";
import { expect, test, vi } from "vitest";

const evening = new Date("2026-12-23T21:30:00Z");
const message = { to: bob, message: toMessage("m1"), room: design };

test("a test can print what happened, line by line, with the clock that it holds", async () => {
  const { notify, advance, next, timeline } = start();

  expect(await timeline()).toBe("2026-12-23 12:00:00  now");

  next.push("busy");
  await notify.chat.newMessage(message, none);
  await notify.chat.newMessage(message, none);
  await advance("5m");
  await notify.chat.newMessage.seen({ to: bob, room: design });

  expect((await timeline()).split("\n")).toEqual([
    '2026-12-23 12:00:00  chat.newMessage for user "bob": queued',
    '2026-12-23 12:00:00  chat.newMessage for user "bob": duplicate',
    '2026-12-23 12:00:00  chat.newMessage by inbox for user "bob": submitted',
    '2026-12-23 12:00:30  chat.newMessage by push for user "bob": submitted',
    '2026-12-23 12:05:00  chat.newMessage for user "bob": seen',
    '2026-12-23 12:05:00  chat.newMessage by email for user "bob": dropped by seen',
    "2026-12-23 12:05:00  now",
  ]);
});

test("the same test writes the same lines in every run, or nobody could compare them", async () => {
  const timelines = new Set<string>();

  for (let run = 0; run < 20; run += 1) {
    const { notify, advance, timeline } = start();

    await notify.chat.newMessage({ ...message, to: [bob, ann] }, none);
    await advance("1m");
    timelines.add(await timeline());
  }

  expect(timelines.size).toBe(1);
});

test("what was rolled back stands there as rolled back", async () => {
  const { notify, transaction, timeline } = start();

  const order = transaction(async (tx) => {
    await notify.chat.newMessage(message, { tx });

    throw new Error("Out of stock");
  });

  await expect(order).rejects.toThrow("Out of stock");

  expect((await timeline()).split("\n")).toEqual([
    '2026-12-23 12:00:00  chat.newMessage for user "bob": queued',
    "2026-12-23 12:00:00  rolled back, with everything that was sent in it",
    "2026-12-23 12:00:00  now",
  ]);
});

test("an error of your own code stands there with its words, and is printed as before", async () => {
  const print = vi.spyOn(console, "error").mockImplementation(() => {});
  const { notify, advance, timeline } = startGuestbook([]);

  await notify.a.broken({ to: bob, title: "Hi" }, none);
  await advance("1h");

  expect((await timeline()).split("\n")).toEqual([
    '2026-12-23 12:00:00  a.broken for user "bob": queued',
    '2026-12-23 12:00:00  a.broken by post for user "bob": threw Error: There is no such room',
    '2026-12-23 12:01:00  a.broken by post for user "bob": threw Error: There is no such room',
    '2026-12-23 12:02:00  a.broken by post for user "bob": threw Error: There is no such room',
    '2026-12-23 12:03:00  a.broken by post for user "bob": threw Error: There is no such room',
    '2026-12-23 12:03:00  a.broken by post for user "bob": failed, threw',
    "2026-12-23 13:00:00  now",
  ]);
  expect(print).toHaveBeenCalledTimes(4);
});

test("moved, not there any more, still waiting: every answer has a line", async () => {
  const { notify, advance, timeline } = start({ now: evening });

  await notify.chat.newMessage(message, planned("2026-12-24T12:00:00Z"));
  await notify.chat.newMessage(message, planned("2026-12-24T13:00:00Z"));
  await notify.chat.newMessage({ ...message, to: eve }, none);
  await advance("12h");

  expect((await timeline()).split("\n")).toEqual([
    '2026-12-23 21:30:00  chat.newMessage for user "bob": queued',
    '2026-12-23 21:30:00  chat.newMessage for user "bob": moved',
    '2026-12-23 21:30:00  chat.newMessage for user "eve": queued',
    '2026-12-23 21:30:00  chat.newMessage by push for user "eve": dropped by gone',
    '2026-12-23 21:30:00  chat.newMessage by inbox for user "eve": dropped by gone',
    '2026-12-23 22:30:00  chat.newMessage by email for user "eve": dropped by gone',
    "2026-12-24 09:30:00  now",
    '2026-12-24 13:00:00  chat.newMessage by push for user "bob": waits until then',
    '2026-12-24 13:00:00  chat.newMessage by inbox for user "bob": waits until then',
    '2026-12-24 14:00:00  chat.newMessage by email for user "bob": waits until then',
  ]);
});

test("one that waits for another channel says so", async () => {
  const { notify, next, advance, timeline } = start();

  next.email("busy");
  await notify.account.signInCode(
    { to: bob, attempt: { id: "a1" }, code: "4711" },
    none,
  );
  await advance("1s");

  expect((await timeline()).split("\n")).toEqual([
    '2026-12-23 12:00:00  account.signInCode for user "bob": queued',
    "2026-12-23 12:00:01  now",
    '2026-12-23 12:00:30  account.signInCode by email for user "bob": waits until then',
    '2026-12-23 12:01:00  account.signInCode by sms for user "bob": waits for email',
  ]);
});
