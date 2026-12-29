import { memory, Pong, quietHours } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { none, toUser } from "src/laws/people.fixture";
import { channels } from "src/sample/channels";
import { people } from "src/sample/people";
import { createTestPong } from "src/testing/createTestPong";
import type { At } from "src/types/At";
import { expect, test } from "vitest";

const berlin = toUser("berlin", { zone: "Europe/Berlin" });

/** The night in which the clocks of Berlin go from 03:00 back to 02:00, at one o'clock in UTC. */
const FIRST = "2026-10-25T00:30:00.000Z";
const SECOND = "2026-10-25T01:30:00.000Z";
const DAY_AFTER = "2026-10-26T01:30:00.000Z";

const start = (now: string) => {
  const night = new Pong({
    store: memory(),
    channels,
    people,
    mode: "live",
    plugins: [quietHours({ from: "22:00", until: "02:30" })],
  });

  const daily = night.notification({
    ...hello,
    kind: "urgent",
    channels: { push: "now" },
  });

  const calm = night.notification({ ...hello, channels: { push: "now" } });

  const { notify, advance, outbox } = createTestPong(
    night.serve({ a: { daily, calm } }),
    { now: new Date(now), people: { user: [berlin] } },
  );

  return {
    advance,
    daily: (n: number, at: At) =>
      notify.a.daily({ to: berlin, n }, { ...none, at }),
    calm: () => notify.a.calm({ to: berlin, n: 1 }, none),
    listTimes: () => outbox.push.map(({ at }) => at.toISOString()),
  };
};

test.each<{ way: string; at: At }>([
  { way: "next", at: { next: "02:30" } },
  { way: "on", at: { on: "2026-03-29", time: "02:30" } },
])(
  "the clocks skip half past two: with $way, it goes as soon as they have moved",
  async ({ at }) => {
    const { daily, advance, listTimes } = start("2026-03-28T12:00:00Z");

    await daily(1, at);
    await advance("2d");

    expect(listTimes()).toEqual(["2026-03-29T01:00:00.000Z"]);
  },
);

test("half past two comes twice: an app that plans the next one after each goes on once a day", async () => {
  const { daily, advance, listTimes } = start("2026-10-24T12:00:00Z");

  for (const n of [1, 2, 3]) {
    await daily(n, { next: "02:30" });

    while (listTimes().length < n) {
      await advance("10m");
    }
  }

  expect(listTimes()).toEqual([FIRST, DAY_AFTER, "2026-10-27T01:30:00.000Z"]);
});

test("the same one is asked for again before half past two comes a second time: it went already", async () => {
  const { daily, advance, listTimes } = start("2026-10-25T00:20:00Z");

  await daily(1, { next: "02:30" });
  await advance("20m");

  expect(await daily(1, { next: "02:30" })).toMatchObject({
    status: "duplicate",
  });

  await advance("2d");

  expect(listTimes()).toEqual([FIRST]);
});

test.each([
  { now: "2026-10-25T00:29:59Z", clock: "02:29, before the first", at: FIRST },
  { now: "2026-10-25T00:45:00Z", clock: "02:45, after it", at: DAY_AFTER },
  // Once a night: the first one counts, also for whoever asks before the second.
  { now: "2026-10-25T01:15:00Z", clock: "02:15 again", at: DAY_AFTER },
])("asked for half past two at $clock: $at", async ({ now, at }) => {
  const { daily, advance, listTimes } = start(now);

  await daily(1, { next: "02:30" });
  await advance("3d");

  expect(listTimes()).toEqual([at]);
});

test.each([
  { night: "skipped", now: "2026-03-29T00:30:00Z", at: "2026-03-29T01:00:00Z" },
  { night: "the first", now: "2026-10-25T00:15:00Z", at: FIRST },
  { night: "the second", now: "2026-10-25T01:15:00Z", at: SECOND },
])(
  "quiet until half past two, and that one is $night: nobody waits a day",
  async ({ now, at }) => {
    const { calm, advance, listTimes } = start(now);

    await calm();
    await advance("3d");

    expect(listTimes()).toEqual([new Date(at).toISOString()]);
  },
);
