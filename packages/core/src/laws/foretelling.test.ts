import { createPreview } from "src/development";
import { HeldClock } from "src/engine/time/HeldClock";
import type { Decision, Duration } from "src/index";
import { memory, plugin, quietHours } from "src/index";
import { openDesk, toMember } from "src/laws/desk.fixture";
import { ask, findPort } from "src/laws/page.fixture";
import { noon, none } from "src/laws/people.fixture";
import { startWorld } from "src/testing/startWorld";
import { afterEach, expect, test, vi } from "vitest";

const HOUR = 3_600_000;
const DAY: "1d" = "1d";
const bob = { id: "bob" };

const start = (
  options: Parameters<typeof openDesk>[0] = {},
  world: { history?: Duration } = {},
) =>
  startWorld(openDesk(options), {
    ...world,
    clock: new HeldClock(noon),
    people: { user: [toMember("bob")] },
  });

/** Holds everything until then, and says so for no longer than this at once. */
const holdUntil = (end: Date, step = Infinity) =>
  plugin({
    name: "hold",
    before: ({ now }): Decision => {
      if (now >= end) {
        return { status: "go" };
      }

      return {
        status: "wait",
        until: new Date(Math.min(now.getTime() + step, end.getTime())),
      };
    },
  });

afterEach(() => {
  vi.useRealTimers();
});

test("a plan counts what a limit counts, also what is so old that only its key is left", async () => {
  const { notify, advance } = start({}, { history: "1d" });

  await notify.a.weekly({ to: bob, title: "One" }, none);
  await advance("3d");
  await advance("1m");

  expect(await notify.a.weekly.explain({ to: bob, title: "One" })).toEqual([]);
  expect(await notify.a.weekly.plan({ to: bob, title: "Two" })).toEqual({
    status: "limited",
  });
  expect(await notify.a.weekly({ to: bob, title: "Two" }, none)).toMatchObject({
    status: "limited",
  });

  await advance("5d");

  expect(await notify.a.weekly.plan({ to: bob, title: "Two" })).toMatchObject({
    status: "queued",
  });
});

test("a plugin that this store makes impossible is no reason to promise anything", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});

  const calm = plugin({
    name: "calm",
    before: async ({ sent }): Promise<Decision> => {
      if ((await sent.count("7d")) < 3) {
        return { status: "go" };
      }

      return { status: "drop" };
    },
  });

  const { notify, advance, outbox } = start(
    { plugins: [calm] },
    { history: "1h" },
  );

  await expect(notify.a.hello.plan({ to: bob, title: "Hi" })).rejects.toThrow(
    'the plugin "calm" threw: A plugin counts longer than',
  );
  await notify.a.hello({ to: bob, title: "Hi" }, none);
  await advance("2h");
  expect(outbox.push).toEqual([]);
});

test("if nobody can say who somebody is, a plan says that, and does not ask for a whole day", async () => {
  const print = vi.spyOn(console, "error").mockImplementation(() => {});

  const people = vi.fn(async (): Promise<never> => {
    throw new Error("The database is away");
  });

  const { notify } = openDesk({ people });

  await expect(notify.a.hello.plan({ to: bob, title: "Hi" })).rejects.toThrow(
    "Nobody knows what would happen to a.hello, because nobody could be asked about this person: The database is away",
  );
  expect(people).toHaveBeenCalledTimes(1);
  expect(print).not.toHaveBeenCalled();
});

test("a plan over thousands of steps asks for the person once, and lets everybody else have their turn", async () => {
  const people = vi.fn(async () => [toMember("bob")]);
  const end = new Date(Date.now() + 2 * 24 * HOUR);

  const { notify } = openDesk({
    people,
    plugins: [holdUntil(end, 20_000)],
  });

  const began = performance.now();
  let last = began;
  let longest = 0;

  const look = () => {
    longest = Math.max(longest, performance.now() - last);
    last = performance.now();
  };

  const timer = setInterval(look, 1);

  const { channels } = await notify.a.slow
    .plan({ to: bob, title: "Hi" })
    .then((planned) => {
      if (planned.status !== "queued") {
        throw new Error("Nobody has sent this before");
      }

      return planned;
    });

  clearInterval(timer);
  look();

  expect(channels.push?.at).toEqual(end);
  expect(people).toHaveBeenCalledTimes(1);
  expect(longest).toBeLessThan((last - began) / 3);
}, 10_000);

test("who held it is named for somebody whose id has several fields, in whatever order", async () => {
  const end = new Date(Date.now() + HOUR);
  const { notify } = openDesk({ plugins: [holdUntil(end)] });

  expect(
    await notify.a.hello.plan({
      to: { id: { workspace: "acme", member: "bob" } },
      title: "Hi",
    }),
  ).toMatchObject({ channels: { push: { at: end, held: { by: "hold" } } } });
});

test("whoever joins others that are held is held by the same plugin", async () => {
  const night = new Date("2026-12-23T23:30:00Z");
  const morning = new Date("2026-12-24T08:00:00Z");

  vi.useFakeTimers({ now: night, toFake: ["Date"] });

  const { notify, worker } = openDesk({
    plugins: [quietHours({ from: "22:00", until: "08:00" })],
  });

  await notify.a.together({ to: bob, title: "One" }, none);
  await worker.run();

  expect(await notify.a.together.plan({ to: bob, title: "Two" })).toMatchObject(
    {
      channels: {
        push: { at: morning, held: { by: "quietHours", since: night } },
      },
    },
  );
});

test("whoever joins others that were planned for later is held by nobody", async () => {
  const night = new Date("2026-12-23T23:30:00Z");
  const morning = new Date("2026-12-24T08:00:00Z");

  vi.useFakeTimers({ now: night, toFake: ["Date"] });

  const { notify } = openDesk({
    plugins: [quietHours({ from: "22:00", until: "08:00" })],
  });

  await notify.a.together({ to: bob, title: "One" }, { ...none, at: morning });

  expect(
    await notify.a.together.plan({ to: bob, title: "Two" }, { at: morning }),
  ).toMatchObject({ channels: { push: { at: morning, held: null } } });
});

test("a plugin that says a quarter of an hour again and again has held it all the time", async () => {
  const evening = new Date("2026-12-23T20:00:00Z");
  const end = new Date("2026-12-24T08:00:00Z");

  vi.useFakeTimers({ now: evening, toFake: ["Date"] });

  const { notify } = openDesk({
    store: memory(),
    plugins: [holdUntil(end, 15 * 60_000)],
  });

  expect(await notify.a.hello.plan({ to: bob, title: "Hi" })).toMatchObject({
    channels: { push: { at: end, held: { by: "hold", since: evening } } },
  });
});

test("the preview page says as well what this store makes impossible", async () => {
  const port = await findPort();

  vi.spyOn(console, "info").mockImplementation(() => {});

  const curious = plugin({
    name: "curious",
    before: async ({ sent }): Promise<Decision> => {
      await sent.count("7d");

      return { status: "go" };
    },
  });

  const month = { "~pong": { ...memory()["~pong"], history: DAY } };
  const served = openDesk({ plugins: [curious], store: month });
  const data = { title: "Hi" };
  const example: [{ data: typeof data }] = [{ data }];

  const started = await createPreview(served, {
    people: { user: [toMember("bob")] },
    examples: {
      a: {
        hello: example,
        weekly: example,
        slow: example,
        together: example,
        later: example,
        code: [{ data: { ...data, code: "4711" } }],
        broken: example,
      },
    },
  }).start({ port });

  if (started.status === "failed") {
    throw started.error;
  }

  const { text } = await ask(port, "/");

  await started.stop();
  expect(text).toContain(
    "A plugin counts longer than the history of the store: 7d",
  );
});
