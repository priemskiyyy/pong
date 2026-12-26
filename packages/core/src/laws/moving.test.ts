import { HeldClock } from "src/engine/time/HeldClock";
import { hello } from "src/laws/hello.fixture";
import { bob, none, noon, planned } from "src/laws/people.fixture";
import { app, pong } from "src/sample/pong";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import { createTestPong } from "src/testing/createTestPong";
import { startWorld } from "src/testing/startWorld";
import type { Trouble } from "src/types/Trouble";
import { expect, test } from "vitest";
import { z } from "zod";

const both = pong.notification({
  ...hello,
  channels: { push: "now", sms: { unless: "push" } },
});

const start = (now = noon) =>
  createTestPong(pong.serve({ a: { both } }), {
    now,
    people: { user: [bob] },
  });

const listTimes = (sent: { at: Date }[]) =>
  sent.map(({ at }) => at.toISOString());

test("a planned message is moved, also when the same data could be sent again by now", async () => {
  const soon = pong.notification({
    ...hello,
    data: { meeting: z.object({ id: z.string(), title: z.string() }) },
    unique: ({ meeting }) => meeting,
    channels: { push: "now" },
    limit: { max: 1, within: "30d" },
    again: { after: "1h" },
    content: ({ meeting }) => ({
      title: meeting.title,
      text: "",
      opens: app.signIn({}),
    }),
  });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { soon } }),
    { now: noon, people: { user: [bob] } },
  );

  await notify.a.soon(
    { to: bob, meeting: { id: "m", title: "Planning" } },
    planned("2026-12-24T12:00:00Z"),
  );

  await advance("2h");

  expect(
    await notify.a.soon(
      { to: bob, meeting: { id: "m", title: "Review" } },
      planned("2026-12-24T15:00:00Z"),
    ),
  ).toMatchObject({ status: "moved" });

  await advance("2d");

  expect(
    outbox.push.map(({ content, at }) => ({ title: content.title, at })),
  ).toEqual([{ title: "Review", at: new Date("2026-12-24T15:00:00Z") }]);
});

test("what still waits is not sent a second time, however long ago it was planned", async () => {
  const daily = pong.notification({
    ...hello,
    channels: { push: "now" },
    again: { after: "1h" },
  });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { daily } }),
    { now: noon, people: { user: [bob] } },
  );

  const message = { to: bob, n: 1 };

  await notify.a.daily(message, planned("2026-12-24T12:00:00Z"));
  await advance("2h");

  expect(await notify.a.daily(message, none)).toMatchObject({
    status: "duplicate",
  });
  expect(
    await notify.a.daily(message, { ...none, only: ["push"] }),
  ).toMatchObject({ status: "duplicate" });

  await advance("2d");

  expect(listTimes(outbox.push)).toEqual(["2026-12-24T12:00:00.000Z"]);
  expect(await notify.a.daily(message, none)).toMatchObject({
    status: "queued",
  });
});

const alarm = pong.notification({
  ...hello,
  channels: { push: "now", email: { after: "6h", unless: "seen" } },
  again: { after: "1h" },
});

test.each([
  { push: "arrived", trouble: null, isOn: true, status: "queued" },
  {
    push: "may have arrived",
    trouble: "timeout",
    isOn: true,
    status: "queued",
  },
  { push: "was refused", trouble: "refused", isOn: true, status: "duplicate" },
  { push: "is switched off", trouble: null, isOn: false, status: "duplicate" },
] satisfies {
  push: string;
  trouble: Trouble | null;
  isOn: boolean;
  status: string;
}[])(
  "the same alarm an hour later, while an email of the first one waits and its push $push: $status",
  async ({ trouble, isOn, status }) => {
    const { notify, advance, next } = createTestPong(
      pong.serve({ a: { alarm } }),
      { now: noon, people: { user: [bob] } },
    );

    if (trouble !== null) {
      next.push(trouble);
    }

    await notify.a.alarm.prefer({ to: bob, channels: { push: isOn } });
    await notify.a.alarm({ to: bob, n: 1 }, none);
    await advance("1h");

    expect(await notify.a.alarm({ to: bob, n: 1 }, none)).toMatchObject({
      status,
    });
  },
);

test("moved to an earlier time, a later one and into the past: once, at the last one", async () => {
  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { alarm } }),
    { now: noon, people: { user: [bob] } },
  );

  const message = { to: bob, n: 1 };

  for (const time of ["18:00", "14:00", "19:00", "11:59"]) {
    await notify.a.alarm(message, planned(`2026-12-23T${time}:00Z`));
  }

  await advance("1d");

  expect(listTimes(outbox.push)).toEqual(["2026-12-23T12:00:00.000Z"]);
  expect(listTimes(outbox.email)).toEqual(["2026-12-23T17:59:00.000Z"]);
});

test("only and a time: what waits is moved, and what was never tried is planned", async () => {
  const { notify, advance, outbox } = start();
  const message = { to: bob, n: 1 };

  await notify.a.both(message, {
    ...planned("2026-12-23T14:00:00Z"),
    only: ["push"],
  });

  expect(
    await notify.a.both(message, {
      ...planned("2026-12-23T16:00:00Z"),
      only: ["push", "sms"],
    }),
  ).toMatchObject({ status: "queued" });

  await advance("1d");

  expect(listTimes(outbox.push)).toEqual(["2026-12-23T16:00:00.000Z"]);
  expect(listTimes(outbox.sms)).toEqual(["2026-12-23T16:00:00.000Z"]);
});

test("the push is moved, and the sms that waits for it comes along", async () => {
  const { notify, advance, outbox, next } = start();
  const message = { to: bob, n: 1 };

  next.push("refused");
  await notify.a.both(message, planned("2026-12-23T14:00:00Z"));

  await notify.a.both(message, {
    ...planned("2026-12-26T14:00:00Z"),
    only: ["push"],
  });

  await advance("7d");

  expect(listTimes(outbox.sms)).toEqual(["2026-12-26T14:00:00.000Z"]);
});

test("the push is moved and arrives: the sms that came along is not needed", async () => {
  const { notify, advance, outbox } = start();
  const message = { to: bob, n: 1 };

  await notify.a.both(message, planned("2026-12-23T14:00:00Z"));

  await notify.a.both(message, {
    ...planned("2026-12-26T14:00:00Z"),
    only: ["push"],
  });

  await advance("7d");

  expect(listTimes(outbox.push)).toEqual(["2026-12-26T14:00:00.000Z"]);
  expect(outbox.sms).toEqual([]);
});

test("an sms that was chosen by hand is moved, and does not wait for the push again", async () => {
  const { notify, advance, outbox } = start(new Date("2026-12-23T21:59:00Z"));
  const message = { to: bob, n: 1 };

  await notify.a.both(message, none);
  await advance("30m");
  await notify.a.both(message, { ...none, only: ["sms"] });

  expect(
    await notify.a.both(message, planned("2026-12-24T10:00:00Z")),
  ).toMatchObject({ status: "moved" });

  await advance("2d");

  expect(outbox.push).toHaveLength(1);
  expect(listTimes(outbox.sms)).toEqual(["2026-12-24T10:00:00.000Z"]);
});

test("moved after a deploy removed one of its channels: that one says so", async () => {
  const options = {
    clock: new HeldClock(noon),
    people: { user: [bob] },
    database: new MemoryDatabase(),
  };

  const wide = pong.notification({
    ...hello,
    channels: { push: "now", sms: "now" },
  });

  const narrow = pong.notification({ ...hello, channels: { push: "now" } });
  const before = startWorld(pong.serve({ a: { one: wide } }), options);
  const after = startWorld(pong.serve({ a: { one: narrow } }), options);
  const message = { to: bob, n: 1 };

  await before.notify.a.one(message, planned("2026-12-24T12:00:00Z"));
  await after.notify.a.one(message, planned("2026-12-24T15:00:00Z"));
  await after.advance("5d");

  const [found] = await before.notify.a.one.explain(message);

  expect(listTimes(after.outbox.push)).toEqual(["2026-12-24T15:00:00.000Z"]);
  expect(found?.channels.sms.at(-1)?.outcome).toEqual({
    status: "failed",
    reason: "outdated",
  });
});
