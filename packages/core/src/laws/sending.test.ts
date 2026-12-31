import { runInNewContext } from "node:vm";
import { secret } from "src/index";
import { hello } from "src/laws/hello.fixture";
import {
  ann,
  bob,
  design,
  eve,
  none,
  noon,
  planned,
  toMessage,
  toUser,
} from "src/laws/people.fixture";
import { pretend } from "src/laws/pretend.fixture";
import { start } from "src/laws/start.fixture";
import { app, pong } from "src/sample/pong";
import { createTestPong } from "src/testing/createTestPong";
import { expect, test } from "vitest";
import { z } from "zod";

test("the same message twice is one", async () => {
  const { notify, advance, outbox } = start();
  const once = { to: bob, message: toMessage("m1"), room: design };
  const first = await notify.chat.newMessage(once, none);
  const second = await notify.chat.newMessage(once, none);

  await advance("1m");

  expect([first.status, second.status]).toEqual(["queued", "duplicate"]);
  expect(outbox.push).toHaveLength(1);
});

test("rolled back means never sent", async () => {
  const { notify, advance, outbox, transaction } = start();
  const once = { to: bob, message: toMessage("m1"), room: design };

  await expect(
    transaction(async (tx) => {
      await notify.chat.newMessage(once, { tx });

      throw new Error("no");
    }),
  ).rejects.toThrow("no");
  await advance("1h");

  expect(outbox.push).toEqual([]);

  await transaction(async (tx) => {
    expect(await notify.chat.newMessage(once, { tx })).toMatchObject({
      status: "queued",
    });
  });
  await advance("1m");

  expect(outbox.push).toHaveLength(1);
});

test("wrong data is refused before anything is queued", async () => {
  const { notify, advance, outbox } = start();

  const wrong = notify.account.signInCode(
    {
      to: bob,
      attempt: { id: pretend(5) },
      code: "1",
    },
    none,
  );

  await expect(wrong).rejects.toMatchObject({ code: "INVALID_DATA" });
  await expect(wrong).rejects.toThrow("attempt");
  await advance("1m");

  expect(outbox.email).toEqual([]);
});

test("support inbox: somebody answers, so nobody else is bothered any more", async () => {
  const ticket = pong.notification({
    ...hello,
    data: { ticket: z.object({ id: z.string() }) },
    channels: { inbox: "now", email: { after: "1h", unless: "seen" } },
  });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ support: { ticket } }),
    { now: noon, people: { user: [bob, ann, eve] } },
  );

  await notify.support.ticket(
    { to: [bob, ann, eve], ticket: { id: "1" } },
    none,
  );
  await notify.support.ticket({ to: bob, ticket: { id: "2" } }, none);
  await advance("10m");
  await notify.support.ticket.cancel({ ticket: { id: "1" } });
  await advance("2h");

  expect(outbox.inbox).toHaveLength(4);
  expect(outbox.email).toHaveLength(1);
});

test("calendar: a meeting moves, twice, and is then called off", async () => {
  const soon = pong.notification({
    ...hello,
    data: { meeting: z.object({ id: z.string() }) },
    channels: { push: "now" },
  });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ calendar: { soon } }),
    { now: noon, people: { user: [bob] } },
  );

  const plan = async (id: string, at: string) => {
    const { status } = await notify.calendar.soon(
      { to: bob, meeting: { id } },
      planned(at),
    );

    return status;
  };

  expect(await plan("m", "2026-12-23T14:00:00Z")).toBe("queued");
  expect(await plan("m", "2026-12-23T16:00:00Z")).toBe("moved");
  expect(await plan("m", "2026-12-23T15:00:00Z")).toBe("moved");

  await advance("5h");

  expect(outbox.push.map(({ at }) => at)).toEqual([
    new Date("2026-12-23T15:00:00Z"),
  ]);
  expect(await plan("n", "2026-12-23T18:00:00Z")).toBe("queued");

  await notify.calendar.soon.cancel({ to: bob, meeting: { id: "n" } });

  expect(await plan("n", "2026-12-23T19:00:00Z")).toBe("queued");

  await advance("5h");

  expect(outbox.push).toHaveLength(2);
});

test("a meeting gets a new time and a new title: one reminder, with the new title", async () => {
  const soon = pong.notification({
    ...hello,
    data: { meeting: z.object({ id: z.string(), title: z.string() }) },
    unique: ({ meeting }) => meeting,
    channels: { push: "now" },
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
    planned("2026-12-23T14:00:00Z"),
  );

  expect(
    await notify.a.soon(
      { to: bob, meeting: { id: "m", title: "Review" } },
      planned("2026-12-23T15:00:00Z"),
    ),
  ).toMatchObject({ status: "moved" });

  await advance("5h");

  expect(
    outbox.push.map(({ content, at }) => ({ title: content.title, at })),
  ).toEqual([{ title: "Review", at: new Date("2026-12-23T15:00:00Z") }]);
});

test("habit app: the same reminder every day, but a double click is still one", async () => {
  const water = pong.notification({
    ...hello,
    data: { plant: z.string() },
    channels: { push: "now" },
    again: { after: "20h" },
  });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ habits: { water } }),
    { now: noon, people: { user: [bob] } },
  );

  for (const _day of [1, 2, 3]) {
    await notify.habits.water({ to: bob, plant: "Ficus" }, none);
    await notify.habits.water({ to: bob, plant: "Ficus" }, none);
    await advance("1d");
  }

  expect(outbox.push).toHaveLength(3);
});

test("resend the invitation: a double click is one, a minute later is another", async () => {
  const invite = pong.notification({
    ...hello,
    channels: { email: "now" },
    again: { after: "1m" },
  });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { invite } }),
    { now: noon, people: { user: [bob] } },
  );

  await notify.a.invite({ to: bob, n: 1 }, none);
  await notify.a.invite({ to: bob, n: 1 }, none);
  await advance("2m");
  await notify.a.invite({ to: bob, n: 1 }, none);
  await advance("1m");

  expect(outbox.email).toHaveLength(2);
});

test("a bot asks for 500 codes: five are paid for, and the app is told", async () => {
  const code = pong.notification({
    ...hello,
    kind: "urgent",
    data: { attempt: z.string(), code: secret(z.string()) },
    channels: { sms: { content: ({ code }) => ({ text: code }) } },
    limit: { max: 5, within: "1h" },
  });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ account: { code } }),
    { now: noon, people: { user: [bob, ann] } },
  );

  const request = async (to: typeof bob, attempt: string) => {
    const { status } = await notify.account.code(
      { to, attempt, code: "1" },
      none,
    );

    return status;
  };

  const answers: string[] = [];

  for (let attempt = 0; attempt < 500; attempt += 1) {
    answers.push(await request(bob, `${attempt}`));
  }

  expect(await request(ann, "x")).toBe("queued");

  await advance("1m");

  expect(outbox.sms).toHaveLength(6);
  expect(answers.filter((status) => status === "limited")).toHaveLength(495);

  await advance("1h");

  expect(await request(bob, "later")).toBe("queued");
});

test("mentioned and following: one message, and the mention wins", async () => {
  const comment = pong.notification({
    ...hello,
    data: {
      comment: z.object({ id: z.string() }),
      why: z.enum(["mention", "follow"]),
    },
    unique: ({ comment }) => comment,
    channels: { push: "now" },
    content: ({ why }) => ({ title: why, text: "", opens: app.signIn({}) }),
  });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { comment } }),
    { now: noon, people: { user: [bob, ann] } },
  );

  await notify.a.comment(
    { to: bob, comment: { id: "c" }, why: "mention" },
    none,
  );

  const answers = await notify.a.comment(
    { to: [bob, ann], comment: { id: "c" }, why: "follow" },
    none,
  );

  await advance("1m");

  expect(answers.map(({ status }) => status)).toEqual(["duplicate", "queued"]);
  expect(outbox.push.map(({ content }) => content.title)).toEqual([
    "mention",
    "follow",
  ]);
});

test("at nine in the morning, where each of them is", async () => {
  const daily = pong.notification({ ...hello, channels: { push: "now" } });
  const tokyo = toUser("tokyo", { zone: "Asia/Tokyo" });
  const york = toUser("york", { zone: "America/New_York" });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { daily } }),
    { now: noon, people: { user: [tokyo, york] } },
  );

  await notify.a.daily(
    { to: [tokyo, york], n: 1 },
    { tx: "none", at: { next: "09:00" } },
  );
  await advance("2d");

  expect(outbox.push.map(({ at, address }) => ({ at, address }))).toEqual([
    { at: new Date("2026-12-23T14:00:00Z"), address: york.addresses.push[0] },
    { at: new Date("2026-12-24T00:00:00Z"), address: tokyo.addresses.push[0] },
  ]);
});

test("a time that 0.1.0 let people save, with one digit: it is read as with a zero before it", async () => {
  const daily = pong.notification({ ...hello, channels: { push: "now" } });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { daily } }),
    { now: noon, people: { user: [bob] } },
  );

  await notify.a.daily(
    { to: bob, n: 1 },
    { tx: "none", at: pretend({ next: "9:00" }) },
  );
  await notify.a.daily(
    { to: bob, n: 2 },
    { tx: "none", at: pretend({ on: "2026-12-25", time: "9:00" }) },
  );
  await advance("2d");

  expect(outbox.push.map(({ at }) => at)).toEqual([
    new Date("2026-12-24T09:00:00Z"),
    new Date("2026-12-25T09:00:00Z"),
  ]);
});

test("nine in the morning is still nine on the day the clocks change", async () => {
  const daily = pong.notification({ ...hello, channels: { push: "now" } });
  const berlin = toUser("berlin", { zone: "Europe/Berlin" });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { daily } }),
    { now: new Date("2027-03-27T12:00:00Z"), people: { user: [berlin] } },
  );

  await notify.a.daily(
    { to: berlin, n: 1 },
    { tx: "none", at: { next: "09:00" } },
  );
  await advance("2d");

  expect(outbox.push.map(({ at }) => at)).toEqual([
    new Date("2027-03-28T07:00:00Z"),
  ]);
});

test("at nine on the day of the appointment, where each of them is", async () => {
  const daily = pong.notification({ ...hello, channels: { push: "now" } });
  const tokyo = toUser("tokyo", { zone: "Asia/Tokyo" });
  const berlin = toUser("berlin", { zone: "Europe/Berlin" });
  const york = toUser("york", { zone: "America/New_York" });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { daily } }),
    { now: noon, people: { user: [tokyo, berlin, york] } },
  );

  // The clocks of Berlin change on that day.
  await notify.a.daily(
    { to: [tokyo, berlin, york], n: 1 },
    { tx: "none", at: { on: "2027-03-28", time: "09:00" } },
  );
  await advance("100d");

  expect(outbox.push.map(({ at, address }) => ({ at, address }))).toEqual([
    { at: new Date("2027-03-28T00:00:00Z"), address: tokyo.addresses.push[0] },
    { at: new Date("2027-03-28T07:00:00Z"), address: berlin.addresses.push[0] },
    { at: new Date("2027-03-28T13:00:00Z"), address: york.addresses.push[0] },
  ]);
});

test("data and a date of another realm, as fetch gives them in a test with Jest", async () => {
  const ticket = pong.notification({
    ...hello,
    data: { trip: z.object({ city: z.string() }) },
    channels: { push: "now" },
    content: ({ trip }) => ({ ...hello.content(), title: trip.city }),
  });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { ticket } }),
    { now: noon, people: { user: [bob] } },
  );

  const trip = pretend<{ city: string }>(
    runInNewContext('({ city: "Berlin" })'),
  );

  const two = new Date("2026-12-23T14:00:00Z");
  const at = pretend<Date>(runInNewContext(`new Date(${two.getTime()})`));

  await notify.a.ticket({ to: bob, trip }, { tx: "none", at });
  await advance("3h");

  expect(outbox.push).toMatchObject([
    { at: two, content: { title: "Berlin" } },
  ]);
});

test("it is past nine on that day for one of them: they get it at once, and not never", async () => {
  const daily = pong.notification({ ...hello, channels: { push: "now" } });
  const tokyo = toUser("tokyo", { zone: "Asia/Tokyo" });
  const york = toUser("york", { zone: "America/New_York" });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { daily } }),
    { now: noon, people: { user: [tokyo, york] } },
  );

  await notify.a.daily(
    { to: [tokyo, york], n: 1 },
    { tx: "none", at: { on: "2026-12-23", time: "09:00" } },
  );
  await advance("2d");

  expect(outbox.push.map(({ at, address }) => ({ at, address }))).toEqual([
    { at: noon, address: tokyo.addresses.push[0] },
    { at: new Date("2026-12-23T14:00:00Z"), address: york.addresses.push[0] },
  ]);
});

test("that day is long over, and the message would be worth nothing by then: it goes out now, and what comes after it is counted from now", async () => {
  const daily = pong.notification({
    ...hello,
    expires: "10m",
    channels: { push: "now", email: { after: "1h", unless: "seen" } },
  });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { daily } }),
    { now: noon, people: { user: [bob] } },
  );

  await notify.a.daily(
    { to: bob, n: 1 },
    { tx: "none", at: { on: "2026-12-20", time: "09:00" } },
  );
  await advance("2d");

  expect(outbox.push.map(({ at }) => at)).toEqual([noon]);
  expect(outbox.email.map(({ at }) => at)).toEqual([
    new Date("2026-12-23T13:00:00Z"),
  ]);
});

test.each([
  { on: "2027-02-29", because: "that year has no such day" },
  { on: "2027-13-01", because: "no such month" },
  { on: "2027-3-3", because: "it could be anything" },
  { on: "3 March", because: "of which year?" },
  { on: "2027-03-03T09:00:00Z", because: "that is a moment" },
  { on: "", because: "nothing" },
])(
  "on $on: $because, so the sender hears it and nothing is sent",
  async ({ on }) => {
    const daily = pong.notification({ ...hello, channels: { push: "now" } });

    const { notify, advance, outbox } = createTestPong(
      pong.serve({ a: { daily } }),
      { now: noon, people: { user: [bob] } },
    );

    await expect(
      notify.a.daily(
        { to: bob, n: 1 },
        { tx: "none", at: { on, time: "09:00" } },
      ),
    ).rejects.toMatchObject({
      code: "INVALID_DATA",
      message: `"${on}" is not a day. Write for example "2026-03-03"`,
    });

    await advance("100d");

    expect(outbox.push).toEqual([]);
  },
);

test("a zone that nobody knows: the sender hears whose it is, and nothing is sent to anybody", async () => {
  const daily = pong.notification({ ...hello, channels: { push: "now" } });
  const lost = toUser("lost", { zone: "Mars/Base" });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { daily } }),
    { now: noon, people: { user: [bob, lost] } },
  );

  await expect(
    notify.a.daily(
      { to: [bob, lost], n: 1 },
      { tx: "none", at: { next: "09:00" } },
    ),
  ).rejects.toMatchObject({
    code: "INVALID_DATA",
    message: 'Nobody knows the zone "Mars/Base" of user:"lost"',
  });

  await advance("2d");

  expect(outbox.push).toEqual([]);
});

test("one of several cannot get it, and the app goes on with its transaction: nobody gets it", async () => {
  const daily = pong.notification({ ...hello, channels: { push: "now" } });
  const lost = toUser("lost", { zone: "Mars/Base" });

  const { notify, advance, outbox, transaction } = createTestPong(
    pong.serve({ a: { daily } }),
    { now: noon, people: { user: [bob, lost] } },
  );

  await transaction(async (tx) => {
    await expect(
      notify.a.daily({ to: [bob, lost], n: 1 }, { tx, at: { next: "09:00" } }),
    ).rejects.toMatchObject({ code: "INVALID_DATA" });
  });

  await advance("2d");

  expect(outbox.push).toEqual([]);
});

test("explain needs only the person: it finds everything of this notification that they got, and nothing else", async () => {
  const note = pong.notification({ ...hello, channels: { push: "now" } });
  const other = pong.notification({ ...hello, channels: { push: "now" } });

  const { notify, advance } = createTestPong(
    pong.serve({ a: { note, other } }),
    { now: noon, people: { user: [bob, ann] } },
  );

  const first = await notify.a.note({ to: bob, n: 1 }, none);
  const second = await notify.a.note({ to: bob, n: 2 }, none);

  await notify.a.note({ to: ann, n: 1 }, none);
  await notify.a.other({ to: bob, n: 1 }, none);
  await advance("1m");

  const found = await notify.a.note.explain({ to: bob });

  expect([first, second]).toEqual(
    found.map(({ id }) => ({ status: "queued", id })),
  );
  expect(await notify.a.note.explain({ to: eve })).toEqual([]);
});

test("it failed, and somebody presses send again", async () => {
  const retried = pong.notification({ ...hello, channels: { email: "now" } });

  const { notify, advance, outbox, next } = createTestPong(
    pong.serve({ a: { retried } }),
    { now: noon, people: { user: [bob] } },
  );

  const once = { to: bob, n: 1 };

  next.email("refused");
  await notify.a.retried(once, none);
  await advance("1m");

  expect(await notify.a.retried(once, none)).toMatchObject({
    status: "duplicate",
  });
  expect(
    await notify.a.retried(once, { tx: "none", only: ["email"] }),
  ).toMatchObject({ status: "queued" });

  await advance("1m");

  expect(
    await notify.a.retried(once, { tx: "none", only: ["email"] }),
  ).toMatchObject({ status: "duplicate" });
  expect(outbox.email).toHaveLength(1);
});

test("a limit counts what was asked for, also if it was cancelled before it left", async () => {
  const note = pong.notification({
    ...hello,
    channels: { email: { after: "1h", unless: "seen" } },
    limit: { max: 1, within: "1d" },
  });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { note } }),
    { now: noon, people: { user: [bob] } },
  );

  await notify.a.note({ to: bob, n: 1 }, none);
  await notify.a.note.cancel({ n: 1 });

  expect(await notify.a.note({ to: bob, n: 2 }, none)).toEqual({
    status: "limited",
  });

  await advance("1d");

  expect(await notify.a.note({ to: bob, n: 3 }, none)).toMatchObject({
    status: "queued",
  });
  expect(outbox.email).toEqual([]);
});
