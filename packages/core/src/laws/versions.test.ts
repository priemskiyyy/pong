import { HeldClock } from "src/engine/time/HeldClock";
import { channel, memory, plugin, Pong } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { bob, none, noon } from "src/laws/people.fixture";
import { createSignal } from "src/laws/signal.fixture";
import { createPost } from "src/laws/small.fixture";
import type { UserId } from "src/sample/ids/UserId";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import { startWorld } from "src/testing/startWorld";
import type { Answer } from "src/types/Answer";
import { expect, test } from "vitest";
import { z } from "zod";

const toUser = (id: UserId) => ({
  id,
  locale: "en",
  zone: "UTC",
  addresses: { letter: `${id}`, post: `${id}` },
});

/** Servers of both versions of an app, on one database. The old one knows neither the channel `post` nor what goes through it. */
const start = (send: () => Promise<Answer>) => {
  const options = {
    clock: new HeldClock(noon),
    database: new MemoryDatabase(),
    people: { user: [toUser(bob.id)] },
    isLive: true,
  };

  const { post: letter } = createPost();

  const post = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    rate: { total: "1/min" },
    idempotent: "10m",
    send,
  });

  // Somebody listens, so that what the provider throws is not printed.
  const plugins = [plugin({ name: "listening", after: () => {} })];

  const shared = {
    store: memory(),
    people: { user: async (ids: UserId[]) => ids.map(toUser) },
    plugins,
  };

  const before = new Pong({ ...shared, channels: { letter }, mode: "live" });
  const after = new Pong({ ...shared, channels: { post }, mode: "live" });

  const past = before.notification({ ...hello, channels: { letter: "now" } });
  const fresh = after.notification({ ...hello, channels: { post: "now" } });

  return {
    old: startWorld(before.serve({ a: { past } }), options),
    startNew: () => startWorld(after.serve({ a: { fresh } }), options),
  };
};

test("a new notification has a long queue, and an old server still runs: it does not throw the queue away", async () => {
  let sent = 0;

  const { old, startNew } = start(async () => {
    sent += 1;

    return { status: "submitted" };
  });

  const { notify, advance } = startNew();

  for (let n = 1; n <= 30; n += 1) {
    await notify.a.fresh({ to: bob, n }, none);
  }

  for (let minute = 0; minute < 40; minute += 1) {
    await advance("1m");
    await old.advance("0m");
  }

  expect(sent).toBe(30);
});

test("the new version is gone for good: what only it knew ends, and says so", async () => {
  const { old, startNew } = start(async () => ({ status: "submitted" }));
  const { notify, advance } = startNew();

  for (const n of [1, 2, 3]) {
    await notify.a.fresh({ to: bob, n }, none);
  }

  await advance("1m");
  await old.advance("3m");

  const explain = async () => {
    const [found] = await notify.a.fresh.explain({ to: bob, n: 3 });

    return found?.channels.post.at(-1)?.outcome;
  };

  expect(await explain()).toMatchObject({ status: "pending" });

  await old.advance("5m");

  expect(await explain()).toEqual({ status: "failed", reason: "outdated" });
});

test("a new server dies while it sends, and an old one cleans up: the next new one still asks again", async () => {
  const begun = createSignal();
  const over = createSignal();
  let asked = 0;

  const { old, startNew } = start(async () => {
    asked += 1;

    if (asked === 1) {
      begun.give();
      // Nothing of this server happens until the test is over.
      await over.given;
    }

    return { status: "submitted" };
  });

  const dying = startNew();

  await dying.notify.a.fresh({ to: bob, n: 1 }, none);
  await old.advance("4m");

  const lastBreath = dying.advance("0m");

  await begun.given;
  await old.advance("2m");

  const { notify, advance } = startNew();

  await advance("5m");

  const [found] = await notify.a.fresh.explain({ to: bob, n: 1 });

  expect(asked).toBe(2);
  expect(found?.channels.post.at(-1)?.outcome).toMatchObject({
    status: "submitted",
  });

  over.give();
  await lastBreath;
});

test("a new server dies while it sends, and only old ones are left: nobody knows if it arrived", async () => {
  const begun = createSignal();
  const over = createSignal();

  const { old, startNew } = start(async () => {
    begun.give();
    await over.given;

    return { status: "submitted" };
  });

  const { notify, advance } = startNew();

  await notify.a.fresh({ to: bob, n: 1 }, none);

  const lastBreath = advance("0m");

  await begun.given;
  await old.advance("20m");

  const [found] = await notify.a.fresh.explain({ to: bob, n: 1 });

  expect(found?.channels.post.at(-1)?.outcome).toEqual({
    status: "indeterminate",
    reason: "crashed",
  });

  over.give();
  await lastBreath;
});
