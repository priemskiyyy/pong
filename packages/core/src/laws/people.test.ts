import { HeldClock } from "src/engine/time/HeldClock";
import {
  limits,
  link,
  memory,
  Pong,
  preferences,
  quietHours,
  secret,
  secrets,
} from "src/index";
import { hello } from "src/laws/hello.fixture";
import {
  ann,
  bob,
  design,
  none,
  noon,
  ops,
  toMessage,
} from "src/laws/people.fixture";
import { pretend } from "src/laws/pretend.fixture";
import { start } from "src/laws/start.fixture";
import { ServerDatabase } from "src/races/app/ServerDatabase";
import { channels } from "src/sample/channels";
import { Email } from "src/sample/ids/Email";
import { UserId } from "src/sample/ids/UserId";
import { app, pong } from "src/sample/pong";
import { vault } from "src/sample/vault";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import { createTestPong } from "src/testing/createTestPong";
import { startWorld } from "src/testing/startWorld";
import { expect, test } from "vitest";
import { z } from "zod";

test("news only for people who said yes, and people switch things off", async () => {
  const { notify, advance, outbox } = start();
  const { issue } = notify.account;

  await issue({ to: bob, issue: { number: 1, title: "Winter" } }, none);
  await advance("1m");

  expect(outbox.email).toEqual([]);

  await issue.prefer({ to: bob, channels: { email: true } });
  await issue({ to: bob, issue: { number: 2, title: "Spring" } }, none);
  await notify.chat.newMessage.prefer({ to: bob, channels: { push: false } });
  await notify.chat.newMessage(
    { to: bob, message: toMessage("m1"), room: design },
    none,
  );
  await advance("1m");

  expect(outbox.email).toHaveLength(1);
  expect(outbox.push).toEqual([]);
  expect(outbox.inbox).toHaveLength(1);
});

test("a settings screen: read, switch one, switch all push off and on again", async () => {
  const one = pong.notification({
    ...hello,
    channels: { push: "now", inbox: "now" },
  });

  const two = pong.notification({
    ...hello,
    channels: { push: "now", email: { default: "off" } },
  });

  const code = pong.notification({
    ...hello,
    kind: "urgent",
    channels: { push: "now", sms: "now" },
  });

  const alert = pong.notification({
    ...hello,
    to: "team",
    channels: { slack: "now" },
    content: () => ({
      title: "Hello",
      text: "",
      opens: link("https://acme.example"),
    }),
  });

  const { notify, person, advance, outbox } = createTestPong(
    pong.serve({ a: { one, two, code, alert } }),
    { now: noon, people: { user: [bob], team: [ops] } },
  );

  const me = person({ user: bob });

  // Codes go by SMS, too, and nobody can switch those off. And Slack is for the team.
  expect(await me.settings()).toEqual({
    all: { push: true, inbox: true, email: true },
    each: {
      a: {
        one: { push: true, inbox: true },
        two: { push: true, email: false },
      },
    },
  });
  expect(await person({ team: ops }).settings()).toEqual({
    all: { slack: true },
    each: { a: { alert: { slack: true } } },
  });

  await notify.a.one.prefer({ to: bob, channels: { push: false } });
  await me.prefer({ push: false });

  const settings = await me.settings();

  expect(settings.all).toMatchObject({ push: false, email: true });
  expect(settings.each.a.one.push).toBe(false);
  expect(settings.each.a.two.push).toBe(true);

  await notify.a.one({ to: bob, n: 1 }, none);
  await notify.a.two({ to: bob, n: 1 }, none);
  await notify.a.code({ to: bob, n: 1 }, none);
  await advance("1m");

  expect(outbox.push).toHaveLength(1);
  expect(outbox.inbox).toHaveLength(1);

  await me.prefer({ push: true });
  await notify.a.one({ to: bob, n: 2 }, none);
  await notify.a.two({ to: bob, n: 2 }, none);
  await advance("1m");

  expect(outbox.push).toHaveLength(2);
});

test("off by default: no email until somebody switches it on", async () => {
  const liked = pong.notification({
    ...hello,
    channels: { inbox: "now", email: { when: "now", default: "off" } },
  });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { liked } }),
    { now: noon, people: { user: [bob] } },
  );

  await notify.a.liked({ to: bob, n: 1 }, none);
  await advance("1m");
  await notify.a.liked.prefer({ to: bob, channels: { email: true } });
  await notify.a.liked({ to: bob, n: 2 }, none);
  await advance("1m");

  expect(outbox.inbox).toHaveLength(2);
  expect(outbox.email).toHaveLength(1);
});

test("an inbox: the newest first, a red number, one read, all read, and no email for what was read", async () => {
  const counted = pong.notification({
    ...hello,
    channels: { inbox: "now", email: { after: "1h", unless: "seen" } },
    content: ({ n }) => ({ title: `${n}`, text: "", opens: app.signIn({}) }),
  });

  const { notify, person, advance, outbox } = createTestPong(
    pong.serve({ a: { counted } }),
    { now: noon, people: { user: [bob, ann] } },
  );

  const me = person({ user: bob });

  for (const n of [1, 2, 3, 4, 5]) {
    await notify.a.counted({ to: [bob, ann], n }, none);
    await advance("1m");
  }

  const first = await me.inbox({ max: 2 });
  const [newest, last] = first.items;

  expect(first.items.map(({ title }) => title)).toEqual(["5", "4"]);
  expect(first).toMatchObject({ unseen: { count: 5 }, more: true });

  if (newest === undefined || last === undefined) {
    throw new Error("The inbox is empty");
  }

  const second = await me.inbox({ max: 3, before: last });

  expect(second.items.map(({ title }) => title)).toEqual(["3", "2", "1"]);
  expect(second.more).toBe(false);

  await me.seen(newest);
  await notify.a.counted.seen({ to: bob, n: 1 });

  const read = await me.inbox();

  expect(read.unseen.count).toBe(3);
  expect(read.items[0]?.seen).toEqual(expect.any(Date));

  await me.seen("all");

  expect((await me.inbox()).unseen.count).toBe(0);
  expect((await person({ user: ann }).inbox()).unseen.count).toBe(5);

  await advance("2h");

  expect(new Set(outbox.email.map(({ address }) => address))).toEqual(
    new Set([ann.addresses.email]),
  );
});

test("somebody opens a room again that they have read: whatever is old in it costs nothing", async () => {
  const chat = pong.notification({
    ...hello,
    data: { ...hello.data, room: z.string() },
    channels: { inbox: "now", email: { after: "1h", unless: "seen" } },
  });

  const room = "kitchen";
  const asked: string[] = [];

  const database = new ServerDatabase(new MemoryDatabase(), async (label) => {
    asked.push(label);
  });

  const { notify, advance, outbox } = startWorld(pong.serve({ a: { chat } }), {
    clock: new HeldClock(noon),
    database,
    people: { user: [bob] },
  });

  for (const n of [1, 2, 3]) {
    await notify.a.chat({ to: bob, n, room }, none);
  }

  await advance("1m");
  await notify.a.chat.seen({ to: bob, room });
  asked.length = 0;
  await notify.a.chat.seen({ to: bob, room });

  expect(asked).toEqual([
    "find unfinished messages",
    "find deliveries",
    "commit",
  ]);

  await advance("2h");
  expect(outbox.email).toEqual([]);
});

test("somebody deletes the account: nothing is sent and nothing is left", async () => {
  const both = pong.notification({
    ...hello,
    channels: { inbox: "now", email: { after: "1h", unless: "seen" } },
  });

  const { notify, advance, outbox, person } = createTestPong(
    pong.serve({ a: { both } }),
    { now: noon, people: { user: [bob, ann] } },
  );

  await notify.a.both({ to: [bob, ann], n: 1 }, none);
  await advance("1m");
  await person({ user: bob }).forget();
  await advance("2h");

  expect(outbox.email.map(({ address }) => address)).toEqual([
    ann.addresses.email,
  ]);
  expect(await notify.a.both.explain({ to: bob, n: 1 })).toEqual([]);
  expect(await notify.a.both.explain({ to: ann, n: 1 })).toHaveLength(1);
  expect((await person({ user: bob }).inbox()).items).toEqual([]);
});

test("one person in two workspaces has two inboxes and two choices", async () => {
  type MemberId = { user: string; workspace: string };

  const toMember = (id: MemberId) => ({
    id,
    locale: "en",
    zone: "UTC",
    addresses: {
      inbox: UserId.parse(`${id.user}@${id.workspace}`),
      email: Email.parse(`${id.user}@${id.workspace}.com`),
    },
  });

  const team = new Pong({
    store: memory(),
    channels,
    people: { member: async (ids: MemberId[]) => ids.map(toMember) },
    plugins: [
      quietHours({ from: "22:00", until: "08:00" }),
      limits({ max: 30, within: "1h" }),
      preferences(),
      secrets(vault),
    ],
    mode: "live",
  });

  const both = team.notification({
    ...hello,
    to: "member",
    channels: { inbox: "now", email: "now" },
  });

  const acme = toMember({ user: "bob", workspace: "acme" });
  const initech = toMember({ user: "bob", workspace: "initech" });

  const { notify, advance, outbox } = createTestPong(
    team.serve({ a: { both } }),
    { now: noon, people: { member: [acme, initech] } },
  );

  await notify.a.both.prefer({ to: acme, channels: { email: false } });
  await notify.a.both({ to: [acme, initech], n: 1 }, none);
  await advance("1m");

  expect(outbox.inbox).toHaveLength(2);
  expect(outbox.email.map(({ address }) => address)).toEqual([
    "bob@initech.com",
  ]);
});

test("nobody marks what is in the inbox of somebody else", async () => {
  const both = pong.notification({
    ...hello,
    channels: { inbox: "now", email: { after: "1h", unless: "seen" } },
  });

  const { notify, advance, outbox, person } = createTestPong(
    pong.serve({ a: { both } }),
    { now: noon, people: { user: [bob, ann] } },
  );

  await notify.a.both({ to: bob, n: 1 }, none);
  await advance("1m");

  const [item] = (await person({ user: bob }).inbox()).items;

  if (item === undefined) {
    throw new Error("The inbox is empty");
  }

  await person({ user: ann }).seen(item);
  await person({ user: ann }).seen("all");
  await advance("2h");

  expect((await person({ user: bob }).inbox()).unseen.count).toBe(1);
  expect(outbox.email).toHaveLength(1);
});

test("the inbox shows the words of its own channel, and never a secret", async () => {
  const words = { title: "Your code", text: "It is in the email" };

  const code = pong.notification({
    ...hello,
    kind: "urgent",
    data: { digits: secret(z.string()) },
    channels: {
      inbox: {
        content: (message) => ({
          title: `Code ${"digits" in message ? "with" : "without"} digits`,
          text: "",
          link: "/codes",
        }),
      },
      email: "now",
    },
    content: () => ({ ...words, opens: app.signIn({}) }),
  });

  const { notify, advance, person } = createTestPong(
    pong.serve({ a: { code } }),
    { now: noon, people: { user: [bob] } },
  );

  await notify.a.code({ to: bob, digits: "123456" }, none);
  await advance("1m");

  const { items } = await person({ user: bob }).inbox();

  expect(items).toMatchObject([{ title: "Code without digits" }]);
  expect(JSON.stringify(items)).not.toContain("123456");
});

test("somebody left the company while the message waited: nothing is sent, and explain says why", async () => {
  const late = pong.notification({
    ...hello,
    channels: { email: { after: "1h", unless: "seen" } },
  });

  const users = [bob];

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { late } }),
    { now: noon, people: { user: users } },
  );

  await notify.a.late({ to: bob, n: 1 }, none);
  users.pop();
  await advance("2h");

  const [found] = await notify.a.late.explain({ to: bob, n: 1 });

  expect(outbox.email).toEqual([]);
  expect(found?.channels.email.at(-1)?.outcome).toEqual({
    status: "dropped",
    by: "gone",
  });
});

test("a switch that was left out changes nothing", async () => {
  const { notify, person } = start();

  await notify.chat.newMessage.prefer({ to: bob, channels: { push: false } });
  await person({ user: bob }).prefer(pretend({ push: undefined }));

  const { each, all } = await person({ user: bob }).settings();

  expect(all.push).toBe(true);
  expect(each.chat.newMessage.push).toBe(false);
});
