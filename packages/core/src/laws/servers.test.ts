import { HeldClock } from "src/engine/time/HeldClock";
import { limits, memory, Pong } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { bob, none, noon } from "src/laws/people.fixture";
import { createSignal } from "src/laws/signal.fixture";
import { createPost, postPeople, toPostUser } from "src/laws/small.fixture";
import { standStill } from "src/laws/standStill.fixture";
import { ServerDatabase } from "src/races/app/ServerDatabase";
import { pong } from "src/sample/pong";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import { runInDatabase } from "src/testing/runInDatabase";
import { startWorld } from "src/testing/startWorld";
import { expect, test } from "vitest";

/** Everybody waits for the others before the first statement. From then on, they take turns after every one. */
const createMeeting = (expected: number) => {
  const arrived = new Set<string>();

  let begin = () => {};

  const everybody = new Promise<void>((resolve) => {
    begin = resolve;
  });

  return (name: string) => async () => {
    arrived.add(name);

    if (arrived.size === expected) {
      begin();
    }

    await everybody;
    await new Promise((resolve) => setImmediate(resolve));
  };
};

const startServers = () => {
  const database = new MemoryDatabase();
  const clock = new HeldClock(noon);

  const single = pong.notification({ ...hello, channels: { email: "now" } });

  const grouped = pong.notification({
    ...hello,
    group: { by: () => "all", within: "5m" },
    channels: { email: "now" },
  });

  const meet = createMeeting(2);

  const start = (name: string) =>
    startWorld(pong.serve({ inbox: { single, grouped } }), {
      clock,
      database: new ServerDatabase(database, meet(name)),
      people: { user: [bob] },
    });

  return { one: start("one"), other: start("other") };
};

test("two servers send the same message at the same time: it is one", async () => {
  const { one, other } = startServers();
  const message = { to: bob, n: 1 };

  const answers = await Promise.all([
    one.notify.inbox.single(message, none),
    other.notify.inbox.single(message, none),
  ]);

  expect(answers.map(({ status }) => status).sort()).toEqual([
    "duplicate",
    "queued",
  ]);
});

test("two servers send into one group at the same time: one email", async () => {
  const { one, other } = startServers();

  await Promise.all([
    one.notify.inbox.grouped({ to: bob, n: 1 }, none),
    other.notify.inbox.grouped({ to: bob, n: 2 }, none),
  ]);
  await one.advance("1h");

  expect(one.outbox.email).toHaveLength(1);
});

test("no more than one an hour, and two workers have one each: only one leaves", async () => {
  const database = new MemoryDatabase();
  const clock = new HeldClock(noon);
  const { post } = createPost();

  const own = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [limits({ max: 1, within: "1h" })],
    mode: "live",
  });

  const posted = own.notification({ ...hello, channels: { post: "now" } });
  const meet = createMeeting(2);

  const start = (shared: MemoryDatabase) =>
    startWorld(own.serve({ a: { posted } }), {
      clock,
      database: shared,
      people: { user: [toPostUser(bob.id)] },
    });

  const web = start(database);
  const one = start(new ServerDatabase(database, meet("one")));
  const other = start(new ServerDatabase(database, meet("other")));

  await web.notify.a.posted({ to: bob, n: 1 }, none);
  await web.notify.a.posted({ to: bob, n: 2 }, none);
  await Promise.all([one.advance("0m"), other.advance("0m")]);
  await web.advance("5m");

  expect([one, other, web].flatMap(({ outbox }) => outbox.post)).toHaveLength(
    1,
  );
});

test("the app has a transaction open that wrote into a chat of Bob: a code for Bob does not wait for its end", async () => {
  const database = new MemoryDatabase();
  const isAsked = createSignal();
  const mayAnswer = createSignal();
  const mayCommit = createSignal();
  const hasWritten = createSignal();

  const chat = pong.notification({
    ...hello,
    channels: { push: "now", sms: { unless: "push" } },
    group: { by: () => "all", within: "5m" },
    relevant: async () => {
      isAsked.give();
      await mayAnswer.given;

      return true;
    },
  });

  const code = pong.notification({
    ...hello,
    kind: "urgent",
    channels: { push: "now" },
  });

  const served = pong.serve({ a: { chat, code } });

  const options = {
    clock: new HeldClock(noon),
    people: { user: [bob] },
    database,
  };

  const web = startWorld(served, options);
  const one = startWorld(served, options);
  const other = startWorld(served, options);

  await web.notify.a.chat({ to: bob, n: 1 }, none);

  const working = one.advance("0s");

  await isAsked.given;

  // The second message joins the sms of the first one, and then the app waits for something else.
  const paying = runInDatabase(database, async (tx) => {
    await web.notify.a.chat({ to: bob, n: 2 }, { tx });
    hasWritten.give();
    await mayCommit.given;
  });

  await hasWritten.given;
  mayAnswer.give();
  await standStill();
  await web.notify.a.code({ to: bob, n: 1 }, none);

  const urgent = other.advance("0s");

  await standStill();

  const early = other.outbox.push.length;

  mayCommit.give();
  await Promise.all([paying, working, urgent]);

  expect(early).toBe(1);
});
