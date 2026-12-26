import { HeldClock } from "src/engine/time/HeldClock";
import { channel, memory, plugin, Pong } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { ann, bob, none, noon, planned } from "src/laws/people.fixture";
import { postPeople, toPostUser } from "src/laws/small.fixture";
import { standStill } from "src/laws/standStill.fixture";
import { Nap } from "src/races/app/Nap";
import { ServerDatabase } from "src/races/app/ServerDatabase";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import { createTestPong } from "src/testing/createTestPong";
import { startWorld } from "src/testing/startWorld";
import type { Answer } from "src/types/Answer";
import { expect, test } from "vitest";
import { z } from "zod";

const TOMORROW = new Date("2026-12-24T09:00:00Z");

type Options = {
  send?: (title: string) => Answer;
  isRelevant?: (n: number) => boolean;
  onAsk?: () => void;
};

/** A provider that takes one message a minute for each address, like Slack does with its channels. */
const createServed = ({
  send = () => ({ status: "submitted" }),
  isRelevant = () => true,
  onAsk = () => {},
}: Options = {}) => {
  const post = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    rate: { address: "1/min" },
    send: async ({ content }) => send(content.title),
  });

  const app = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [
      plugin({
        name: "later",
        before: ({ now, notification }) => {
          onAsk();

          if (notification.name === "a.later" && now > noon && now < TOMORROW) {
            return { status: "wait", until: TOMORROW };
          }

          return { status: "go" };
        },
      }),
    ],
    mode: "live",
  });

  const channels = { post: "now" } satisfies { post: "now" };

  const note = app.notification({
    ...hello,
    channels,
    expires: "3h",
    relevant: ({ n }) => isRelevant(n),
    content: ({ n }) => ({ ...hello.content(), title: `${n}` }),
  });

  const chat = app.notification({
    ...hello,
    channels,
    group: { by: () => "all", within: "1m" },
    content: ({ all }) => ({
      ...hello.content(),
      title: all.map(({ n }) => n).join("+"),
    }),
  });

  const later = app.notification({ ...hello, channels });
  const code = app.notification({ ...hello, channels, kind: "urgent" });

  return app.serve({ a: { note, chat, later, code } });
};

const people = { user: [toPostUser(bob.id), toPostUser(ann.id)] };

const start = (options?: Options) =>
  createTestPong(createServed(options), { now: noon, people });

/** A web server, and a worker that can fall asleep before any of its statements. */
const startTown = () => {
  const served = createServed();
  const clock = new HeldClock(noon);
  const database = new MemoryDatabase();
  const nap = new Nap();

  return {
    nap,
    web: startWorld(served, { clock, database, people }),
    worker: startWorld(served, {
      clock,
      database: new ServerDatabase(database, nap.pass),
      people,
    }),
  };
};

const listMinutes = (sent: { at: Date; content: { title: string } }[]) =>
  sent.map(
    ({ at, content }) =>
      `${content.title}: ${(at.getTime() - noon.getTime()) / 60_000}`,
  );

test("those before them in the line were cancelled: nobody waits behind them", async () => {
  const { notify, advance, outbox } = start();

  for (let n = 1; n <= 40; n += 1) {
    await notify.a.note({ to: bob, n }, none);
  }

  await advance("30s");

  for (let n = 2; n <= 40; n += 1) {
    await notify.a.note.cancel({ to: bob, n });
  }

  await notify.a.note({ to: bob, n: 41 }, none);
  await notify.a.note({ to: bob, n: 42 }, none);
  await advance("30m");

  expect(listMinutes(outbox.post)).toEqual(["1: 0", "41: 1", "42: 2"]);
});

test("all but the last one in the line are cancelled: it moves up", async () => {
  const { notify, advance, outbox } = start();

  for (let n = 1; n <= 40; n += 1) {
    await notify.a.note({ to: bob, n }, none);
  }

  await advance("30s");

  for (let n = 2; n < 40; n += 1) {
    await notify.a.note.cancel({ to: bob, n });
  }

  await advance("1h");

  expect(listMinutes(outbox.post)).toEqual(["1: 0", "40: 1"]);
});

test("all but the last one in the line are useless by now: they take no place, and it moves up", async () => {
  const hidden = new Set<number>();

  const { notify, advance, outbox } = start({
    isRelevant: (n) => !hidden.has(n),
  });

  for (let n = 1; n <= 40; n += 1) {
    await notify.a.note({ to: bob, n }, none);
  }

  await advance("30s");

  for (let n = 2; n < 40; n += 1) {
    hidden.add(n);
  }

  await advance("1h");

  expect(listMinutes(outbox.post)).toEqual(["1: 0", "40: 1"]);
});

test("one in the line is moved to a later time: the others move up", async () => {
  const { notify, advance, outbox } = start();

  for (const n of [1, 2, 3, 4]) {
    await notify.a.note({ to: bob, n }, none);
  }

  await advance("30s");
  await notify.a.note({ to: bob, n: 2 }, planned("2026-12-23T12:30:00Z"));
  await advance("1h");

  expect(listMinutes(outbox.post)).toEqual(["1: 0", "3: 1", "4: 2", "2: 30"]);
});

test("nobody worked for an hour while a hundred stood in a line: they keep their order, and are not asked about again for every place", async () => {
  const clock = new HeldClock(noon);
  let asked = 0;

  const served = createServed({
    onAsk: () => {
      asked += 1;
    },
  });

  const { notify, advance, outbox } = startWorld(served, { clock, people });

  for (let n = 1; n <= 100; n += 1) {
    await notify.a.note({ to: bob, n }, none);
  }

  await advance("30s");
  clock.moveTo(clock.now() + 3_600_000);
  await advance("2h");

  expect(outbox.post.map(({ content }) => Number(content.title))).toEqual(
    Array.from({ length: 100 }, (_, index) => index + 1),
  );
  // When they line up, after the pause, and when it is their turn.
  expect(asked).toBeLessThan(300);
});

test("a worker that is always a little late: nobody is asked about again and again", async () => {
  const clock = new HeldClock(noon);
  let asked = 0;

  const served = createServed({
    onAsk: () => {
      asked += 1;
    },
  });

  const { notify, advance, outbox } = startWorld(served, { clock, people });

  for (let n = 1; n <= 100; n += 1) {
    await notify.a.note({ to: bob, n }, none);
  }

  for (let look = 0; look < 800; look += 1) {
    clock.moveTo(noon.getTime() + look * 11_000);
    await advance("0s");
  }

  expect(outbox.post).toHaveLength(100);
  expect(asked).toBeLessThan(500);
});

test("one of them has to wait until tomorrow: it leaves the line, and nobody waits behind it", async () => {
  const { notify, advance, outbox } = start();

  await notify.a.note({ to: bob, n: 1 }, none);
  await notify.a.later({ to: bob, n: 2 }, none);
  await advance("1m");
  await notify.a.note({ to: bob, n: 3 }, none);
  await notify.a.note({ to: bob, n: 4 }, none);
  await advance("5m");

  expect(listMinutes(outbox.post)).toEqual(["1: 0", "3: 1", "4: 2"]);
});

test("a worker that looks only every seven seconds: whoever comes back a moment too early keeps the place in the line", async () => {
  const clock = new HeldClock(noon);

  const { notify, advance, outbox } = startWorld(createServed(), {
    clock,
    people,
  });

  for (let n = 1; n <= 50; n += 1) {
    await notify.a.note({ to: bob, n }, none);
  }

  for (let look = 0; look < 600; look += 1) {
    clock.moveTo(noon.getTime() + look * 7000);
    await advance("0s");
  }

  expect(outbox.post).toHaveLength(50);
});

test("the provider is busy for half an hour with one of them: the others do not wait behind it", async () => {
  const clock = new HeldClock(noon);
  const asked: string[] = [];

  const served = createServed({
    send: (title) => {
      asked.push(`${title}: ${(clock.now() - noon.getTime()) / 60_000}`);

      if (title === "2") {
        return { status: "busy", after: "30m" };
      }

      return { status: "submitted" };
    },
  });

  const { notify, advance } = startWorld(served, {
    clock,
    people,
    isLive: true,
  });

  await notify.a.note({ to: bob, n: 1 }, none);
  await notify.a.note({ to: bob, n: 2 }, none);
  await advance("1m");
  await notify.a.note({ to: bob, n: 3 }, none);
  await advance("10m");

  expect(asked).toEqual(["1: 0", "2: 1", "3: 2"]);
});

test("somebody cancels one of a group while a worker is before any of its statements: it is not back", async () => {
  let statement = 0;
  let hasSlept = true;

  while (hasSlept) {
    const { web, worker, nap } = startTown();
    const { note, chat } = web.notify.a;

    statement += 1;
    await note({ to: bob, n: 1 }, none);
    await web.advance("0m");
    await chat({ to: bob, n: 2 }, none);
    await chat({ to: bob, n: 3 }, none);
    nap.plan(statement);

    const working = worker.advance("0m");

    await standStill();
    hasSlept = nap.isAsleep;

    const cancelling = chat.cancel({ to: bob, n: 2 });

    await standStill();
    nap.end();
    await Promise.all([working, cancelling]);
    await web.advance("10m");

    const last = web.outbox.post.at(-1);

    expect(last?.content.title, `before statement ${statement}`).toBe("3");
  }

  expect(statement).toBeGreaterThan(10);
}, 180_000);

test("two workers line up one each, whoever is slower: each gets a place of its own", async () => {
  let statement = 0;
  let hasSlept = true;

  while (hasSlept) {
    const { web, worker, nap } = startTown();
    const { note } = web.notify.a;

    statement += 1;
    await note({ to: bob, n: 1 }, none);
    await web.advance("0m");
    await note({ to: bob, n: 2 }, none);
    await note({ to: bob, n: 3 }, none);
    nap.plan(statement);

    const working = worker.advance("0m");

    await standStill();
    hasSlept = nap.isAsleep;

    const others = web.advance("0m");

    await standStill();
    nap.end();
    await Promise.all([working, others]);

    const explained = await Promise.all(
      [2, 3].map((n) => note.explain({ to: bob, n })),
    );

    const places = explained.flatMap(([found]) => {
      const outcome = found?.channels.post.at(-1)?.outcome;

      if (outcome?.status !== "pending") {
        return [];
      }

      return [outcome.until];
    });

    expect(
      places.sort((one, other) => one.getTime() - other.getTime()),
      `before statement ${statement}`,
    ).toEqual([
      new Date("2026-12-23T12:01:00Z"),
      new Date("2026-12-23T12:02:00Z"),
    ]);
  }

  expect(statement).toBeGreaterThan(10);
}, 180_000);
