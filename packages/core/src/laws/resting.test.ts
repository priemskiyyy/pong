import { HeldClock } from "src/engine/time/HeldClock";
import { channel, memory, plugin, Pong } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { bob, none, noon } from "src/laws/people.fixture";
import { createSignal } from "src/laws/signal.fixture";
import { createPost, postPeople, toPostUser } from "src/laws/small.fixture";
import { waitFor } from "src/laws/waitFor.fixture";
import { startWorld } from "src/testing/startWorld";
import type { Answer } from "src/types/Answer";
import { expect, test } from "vitest";
import { z } from "zod";

const sleep = (duration: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, duration);
  });

/** An app whose store says when it is asked, and can be away for a while. */
const startWatched = (send: () => Promise<Answer>) => {
  const inside = memory()["~pong"];
  let transactions = 0;
  let isAway = false;

  const store: ReturnType<typeof memory> = {
    "~pong": {
      ...inside,
      transaction: async (run) => {
        transactions += 1;

        if (isAway) {
          throw new Error("The store is away");
        }

        return inside.transaction(run);
      },
    },
  };

  const post = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    send,
  });

  const app = new Pong({
    store,
    channels: { post },
    people: postPeople,
    plugins: [],
    mode: "live",
  });

  const note = app.notification({ ...hello, channels: { post: "now" } });

  return {
    ...app.serve({ a: { note } }),
    count: () => transactions,
    leave: () => {
      isAway = true;
    },
    comeBack: () => {
      isAway = false;
    },
  };
};

test("all places of a slow provider are taken, and more wait: the worker rests until one is free", async () => {
  const released = createSignal();
  let asked = 0;
  let sent = 0;

  const { notify, worker, count } = startWatched(async () => {
    asked += 1;
    await released.given;
    sent += 1;

    return { status: "submitted" };
  });

  for (let n = 1; n <= 40; n += 1) {
    await notify.a.note({ to: bob, n }, none);
  }

  const running = await worker.start();

  await waitFor(() => {
    expect(asked).toBe(16);
  });

  const before = count();
  const began = performance.now();

  await waitFor(() => {
    expect(count() - before).toBeGreaterThan(25);
  });

  const duration = performance.now() - began;

  released.give();

  await waitFor(() => {
    expect(sent).toBe(40);
  });

  if (running.status === "running") {
    await running.stop();
  }

  // Five looks a second, with a few transactions each. It was fifty looks.
  expect(duration).toBeGreaterThan(500);
});

test("all places but one are taken for long, and a lot waits: whoever is done makes place at once", async () => {
  const released = createSignal();
  const isDone = createSignal();
  let asked = 0;

  const { notify, worker } = startWatched(async () => {
    asked += 1;

    if (asked < 16) {
      await released.given;
    }

    if (asked === 45) {
      isDone.give();
    }

    // Longer than a worker rests after it took something.
    await sleep(20);

    return { status: "submitted" };
  });

  for (let n = 1; n <= 45; n += 1) {
    await notify.a.note({ to: bob, n }, none);
  }

  const began = Date.now();
  const running = worker.run();

  await isDone.given;

  const duration = Date.now() - began;

  released.give();
  await running;

  // About one second. If it only looked every 200 milliseconds, more than six, also on a computer that does nothing else.
  expect(duration).toBeLessThan(4000);
}, 20_000);

test("the store goes away while something is on its way: run() ends only when that is written down", async () => {
  const happened: string[] = [];

  const { notify, worker, count, leave, comeBack } = startWatched(async () => {
    const before = count();

    leave();

    // Until the worker has looked at it.
    await waitFor(() => {
      expect(count()).toBeGreaterThan(before);
    });

    comeBack();
    happened.push("sent");

    return { status: "submitted" };
  });

  await notify.a.note({ to: bob, n: 1 }, none);

  await expect(worker.run()).rejects.toMatchObject({
    code: "STORE_UNAVAILABLE",
  });
  expect(happened).toEqual(["sent"]);

  const [found] = await notify.a.note.explain({ to: bob, n: 1 });

  expect(found?.channels.post.at(-1)?.outcome.status).toBe("submitted");
});

test("a plugin that watches never comes back: the worker still ends", async () => {
  const { post } = createPost();

  const app = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [plugin({ name: "tracking", after: () => new Promise(() => {}) })],
    mode: "live",
  });

  const note = app.notification({ ...hello, channels: { post: "now" } });

  const { notify, advance, outbox } = startWorld(app.serve({ a: { note } }), {
    clock: new HeldClock(noon),
    people: { user: [toPostUser(bob.id)] },
    patience: 20,
  });

  await notify.a.note({ to: bob, n: 1 }, none);
  await advance("1m");

  expect(outbox.post).toHaveLength(1);
});

test("a plugin that watches sends something itself: that goes in the same run, and nobody misses its events", async () => {
  const { post, received } = createPost();
  const heard: string[] = [];

  const app = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [
      plugin({
        name: "chaining",
        after: async (event) => {
          await sleep(20);

          if (event.type === "outcome") {
            await notify.a.second({ to: bob, n: 1 }, none);
          }
        },
      }),
      plugin({
        name: "tracking",
        after: async ({ type, notification }) => {
          await sleep(20);
          heard.push(`${notification.name} ${type}`);
        },
      }),
    ],
    mode: "live",
  });

  const first = app.notification({ ...hello, channels: { post: "now" } });
  const second = app.notification({ ...hello, channels: { post: "now" } });
  const { notify, worker } = app.serve({ a: { first, second } });

  await notify.a.first({ to: bob, n: 1 }, none);

  expect(await worker.run()).toEqual({ next: null });
  expect(received).toHaveLength(2);
  expect(heard).toEqual([
    "a.first queued",
    "a.first outcome",
    "a.second queued",
    "a.second outcome",
    "a.second duplicate",
  ]);
});

test("in a world, too: advance() sends what a plugin sends itself", async () => {
  const { post } = createPost();

  const app = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [
      plugin({
        name: "chaining",
        after: async (event) => {
          await sleep(20);

          if (event.type === "outcome") {
            await world.notify.a.second({ to: bob, n: 1 }, none);
          }
        },
      }),
    ],
    mode: "live",
  });

  const first = app.notification({ ...hello, channels: { post: "now" } });
  const second = app.notification({ ...hello, channels: { post: "now" } });

  const world = startWorld(app.serve({ a: { first, second } }), {
    clock: new HeldClock(noon),
    people: { user: [toPostUser(bob.id)] },
  });

  await world.notify.a.first({ to: bob, n: 1 }, none);
  await world.advance("0m");

  expect(world.outbox.post).toHaveLength(2);
});
