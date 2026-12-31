import { setTimeout } from "node:timers/promises";
import { development } from "src/development";
import { memory, plugin } from "src/index";
import type { Decision } from "src/index";
import { openDesk } from "src/laws/desk.fixture";
import { ask, findPort, press, readOutbox } from "src/laws/page.fixture";
import { none } from "src/laws/people.fixture";
import { createSignal } from "src/laws/signal.fixture";
import { waitFor } from "src/laws/waitFor.fixture";
import { afterEach, expect, test, vi } from "vitest";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const bob = { id: "bob" };
const running: (() => Promise<void>)[] = [];

const start = async (options: Parameters<typeof openDesk>[0] = {}) => {
  const port = await findPort();

  vi.spyOn(console, "info").mockImplementation(() => {});

  const desk = openDesk({ ...options, mode: development({ port }) });
  const started = await desk.worker.start();

  if (started.status === "failed") {
    throw started.error;
  }

  running.push(started.stop);

  return { ...desk, port, stop: started.stop };
};

const listPeople = (count: number) =>
  Array.from({ length: count }, (_, index) => ({ id: `person-${index}` }));

const readHeader = async (port: number, name: string) => {
  const { headers } = await fetch(`http://localhost:${port}/`);

  return headers.get(name);
};

const mute = () => vi.spyOn(console, "error").mockImplementation(() => {});

afterEach(async () => {
  await Promise.all(running.splice(0).map((stop) => stop()));
  vi.restoreAllMocks();
});

test("what waits is on the page, however much came after it", async () => {
  const { notify, port } = await start();
  const morning = new Date(Date.now() + HOUR);

  await notify.a.hello({ to: bob, title: "Wake up" }, { ...none, at: morning });
  await notify.a.later({ to: bob, title: "Important" }, none);
  await waitFor(async () =>
    expect((await readOutbox(port)).sent).toHaveLength(1),
  );
  await notify.a.hello({ to: listPeople(600), title: "Hi" }, none);
  // It comes back when everything that is due was sent. To ask the page itself until then would hold up the worker.
  await press(port, "/skip", "by=1s");

  // One of them was not sent anywhere yet, and the other one was on a phone.
  expect((await readOutbox(port)).waiting).toMatchObject([
    { channel: "push", to: bob },
    { channel: "email", to: bob },
  ]);

  await press(port, "/skip", "by=2h");

  const { sent, waiting } = await readOutbox(port);

  expect(waiting).toEqual([]);
  expect(sent.slice(0, 2)).toMatchObject([
    { channel: "email", to: bob },
    { channel: "push", to: bob },
  ]);
}, 120_000);

test("after a restart, the clock goes on where the store has stopped", async () => {
  const store = memory();
  const first = await start({ store });

  await press(first.port, "/skip", "by=1d");
  await first.notify.a.hello({ to: bob, title: "One" }, none);
  await waitFor(async () =>
    expect((await readOutbox(first.port)).sent).toHaveLength(1),
  );
  await first.stop();

  const before = await readOutbox(first.port).catch(() => null);
  const second = await start({ store });

  await second.notify.a.hello({ to: bob, title: "Two" }, none);
  await waitFor(async () =>
    expect((await readOutbox(second.port)).sent).toHaveLength(2),
  );

  const { sent } = await readOutbox(second.port);
  const [newest, oldest] = sent.map(({ at }) => Date.parse(at));

  expect(before).toBeNull();
  // The one before it says nothing of its words, because another process sent it.
  expect(sent).toMatchObject([
    { letter: { content: { title: "Two" } } },
    { letter: null },
  ]);
  expect(newest).toBeGreaterThanOrEqual(oldest ?? Infinity);
  expect(newest).toBeGreaterThan(Date.now() + DAY - HOUR);
});

test("a plan changes nothing on the page", async () => {
  const end = new Date(Date.now() + 2 * HOUR);

  const busy = plugin({
    name: "busy",
    before: ({ now }): Decision => {
      if (now >= end) {
        return { status: "go" };
      }

      return { status: "wait", until: end };
    },
  });

  const { notify, port } = await start({ plugins: [busy] });

  await notify.a.hello({ to: bob, title: "For then" }, { ...none, at: end });
  expect((await readOutbox(port)).waiting).toMatchObject([{ held: null }]);

  expect(
    await notify.a.hello.plan({ to: bob, title: "What if" }),
  ).toMatchObject({ channels: { push: { at: end, held: { by: "busy" } } } });
  expect((await readOutbox(port)).waiting).toMatchObject([{ held: null }]);
});

test("a plugin is not blamed for the hour that a provider was busy", async () => {
  const end = new Date(Date.now() + HOUR);

  const { notify, port } = await start({
    plugins: [
      plugin({
        name: "hold",
        before: ({ now }): Decision => {
          if (now >= end) {
            return { status: "go" };
          }

          return { status: "wait", until: end };
        },
      }),
    ],
  });

  await notify.a.hello({ to: bob, title: "Hi" }, none);
  await waitFor(async () =>
    expect((await readOutbox(port)).waiting).toMatchObject([
      { held: { by: "hold" } },
    ]),
  );

  for (let tries = 0; tries < 5; tries += 1) {
    await press(port, "/fail", "channel=push&how=busy");
  }

  await press(port, "/skip", "by=1d");

  const { sent } = await readOutbox(port);

  expect(sent).toMatchObject([{ held: null }]);
  expect(Date.parse(`${sent[0]?.at}`)).toBeGreaterThan(end.getTime() + 60_000);
});

test("a letter says what was in it, also if nobody knows whether it arrived", async () => {
  mute();

  const { notify, port } = await start();

  await press(port, "/fail", "channel=push&how=crash-after-submit");
  await notify.a.hello({ to: bob, title: "Hi" }, none);
  await waitFor(async () =>
    expect((await readOutbox(port)).stopped).toHaveLength(1),
  );

  expect((await readOutbox(port)).sent).toMatchObject([
    { letter: { content: { title: "Hi" } }, data: [{ title: "Hi" }] },
  ]);
});

test("a slow channel holds up neither the clock nor the end", async () => {
  const { notify, port, stop } = await start({ rate: "1/s" });

  await notify.a.hello({ to: listPeople(30), title: "Hi" }, none);
  await waitFor(async () =>
    expect((await readOutbox(port)).sent).not.toHaveLength(0),
  );

  const before = performance.now();

  await press(port, "/skip", "by=10s");

  const { sent } = await readOutbox(port);
  const times = sent.map(({ at }) => Date.parse(at));
  const seconds = (Math.max(...times) - Math.min(...times)) / 1_000;

  // Its own speed is kept, but on the clock of the page.
  expect(sent.length).toBeGreaterThanOrEqual(10);
  expect(sent.length).toBeLessThanOrEqual(seconds + 2);
  await stop();
  expect(performance.now() - before).toBeLessThan(3_000);
}, 20_000);

test("the app can stop at any time, however much is due", async () => {
  const hasLeft = createSignal();

  // All of them together take five seconds.
  const slow = plugin({
    name: "slow",
    before: async (): Promise<Decision> => {
      await setTimeout(40);

      return { status: "go" };
    },
    after: ({ type }) => {
      if (type === "outcome") {
        hasLeft.give();
      }
    },
  });

  const { notify, stop } = await start({ plugins: [slow] });

  await notify.a.hello({ to: listPeople(2_000), title: "Hi" }, none);
  await hasLeft.given;

  const before = performance.now();

  await stop();
  expect(performance.now() - before).toBeLessThan(2_000);
}, 60_000);

test("one error is on the page once, however often somebody started the worker", async () => {
  mute();

  const { notify, port, worker } = await start();

  expect(await worker.start()).toMatchObject({ status: "failed" });
  await notify.a.broken({ to: bob, title: "Hi" }, none);
  await waitFor(async () =>
    expect((await readOutbox(port)).errors).not.toHaveLength(0),
  );
  expect((await readOutbox(port)).errors).toHaveLength(1);
});

test("what was forgotten is gone from the page as well", async () => {
  mute();

  const { notify, port, person } = await start();

  await notify.a.hello({ to: bob, title: "A diagnosis" }, none);
  await notify.a.broken({ to: bob, title: "Hi" }, none);
  await waitFor(async () =>
    expect(await readOutbox(port)).toMatchObject({
      sent: [{ to: bob, letter: { content: { title: "A diagnosis" } } }],
      errors: [{ to: bob }],
    }),
  );
  await person({ user: bob }).forget();

  for (const path of ["/outbox.json", "/"]) {
    const { status, text } = await ask(port, path);

    expect(status).toBe(200);
    expect(text).not.toMatch(/diagnosis|\bbob\b|token-7/);
  }
});

test("what was sealed stays out of the data, also if no version of today knows the notification", async () => {
  const store = memory();

  await openDesk({ store }).notify.a.code(
    { to: bob, title: "Hi", code: "K4711" },
    none,
  );

  const port = await findPort();

  vi.spyOn(console, "info").mockImplementation(() => {});

  const { worker } = openDesk({
    store,
    mode: development({ port }),
  }).young();

  const started = await worker.start();

  if (started.status === "failed") {
    throw started.error;
  }

  running.push(started.stop);

  const { waiting } = await readOutbox(port);

  expect(waiting).toMatchObject([{ notification: "a.code", data: [{}] }]);
  // The code has a letter that no random id has.
  expect((await ask(port, "/outbox.json")).text).not.toMatch(/SEALED|K4711/);
});

test("a time that no clock comes back from is refused, and the page goes on", async () => {
  const { port } = await start();

  const far = ["to=%2B275760-09-13T00:00:00Z", "to=2300-01-01", "by=36500000d"];

  for (const fields of far) {
    const { status, text } = await press(port, "/skip", fields);

    expect(status).toBe(400);
    expect(text).toMatch(/hundred years/);
  }

  // Twice what is allowed once.
  expect((await press(port, "/skip", "by=30000d")).status).toBe(303);
  expect((await press(port, "/skip", "by=30000d")).status).toBe(400);
  expect((await ask(port, "/")).status).toBe(200);
});

test("two jumps that are pressed at once are two jumps", async () => {
  // So the first jump is still on its way when somebody presses again.
  const slow = plugin({
    name: "slow",
    before: async (): Promise<Decision> => {
      await setTimeout(500);

      return { status: "go" };
    },
  });

  const { notify, port } = await start({ plugins: [slow] });
  const before = Date.now();

  await notify.a.hello({ to: bob, title: "Hi" }, none);

  await Promise.all([
    press(port, "/skip", "by=1h"),
    press(port, "/skip", "by=1h"),
  ]);

  const { text } = await ask(port, "/outbox.json");
  const [, now = ""] = /"now": ?"([^"]+)"/.exec(text) ?? [];

  expect(Date.parse(now) - before).toBeGreaterThanOrEqual(2 * HOUR);
});

test("a browser may say that a button of the page itself was pressed", async () => {
  const { port } = await start();
  const policy = await readHeader(port, "referrer-policy");

  // With "no-referrer", it says that the origin is "null", as a frame of somebody else does, and a button would do nothing without the script.
  expect(policy).toBe("same-origin");
});
