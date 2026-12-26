import { HeldClock } from "src/engine/time/HeldClock";
import { channel, memory, plugin, Pong, secret, secrets } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { bob, none, noon } from "src/laws/people.fixture";
import { postPeople, toPostUser } from "src/laws/small.fixture";
import { startWorld } from "src/testing/startWorld";
import type { Answer } from "src/types/Answer";
import { expect, test } from "vitest";
import { z } from "zod";

/** A provider that remembers a key for ten minutes. Every request is written down, with its minute. */
const startAsking = async (answer: (count: number) => Answer) => {
  const asked: { key: string; minute: number }[] = [];
  const clock = new HeldClock(noon);

  const post = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    idempotent: "10m",
    send: async ({ key }) => {
      asked.push({ key, minute: (clock.now() - noon.getTime()) / 60_000 });

      return answer(asked.length);
    },
  });

  const own = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    // Somebody listens, so that what the provider throws is not printed.
    plugins: [plugin({ name: "listening", after: () => {} })],
    mode: "live",
  });

  const note = own.notification({
    ...hello,
    channels: { post: "now" },
    expires: "1d",
  });

  const { notify, advance } = startWorld(own.serve({ a: { note } }), {
    clock,
    people: { user: [toPostUser(bob.id)] },
    isLive: true,
  });

  await notify.a.note({ to: bob, n: 1 }, none);

  return {
    asked,
    advance,
    explain: async () => {
      const [found] = await notify.a.note.explain({ to: bob, n: 1 });

      return found?.channels.post.at(-1)?.outcome;
    },
  };
};

test("busy for a while, and then the connection breaks: the same request goes out again before its key is forgotten", async () => {
  const { asked, advance, explain } = await startAsking((count) => {
    if (count <= 5) {
      return { status: "busy" };
    }

    if (count <= 8) {
      throw new Error("The connection broke");
    }

    return { status: "submitted" };
  });

  await advance("1d");

  expect(asked.map(({ minute }) => minute)).toEqual([
    0, 0.5, 1.5, 3.5, 7.5,
    // The first doubt, and from here on again after half a minute.
    15.5, 16, 17, 19,
  ]);
  expect(new Set(asked.slice(5).map(({ key }) => key)).size).toBe(1);
  expect(await explain()).toMatchObject({ status: "submitted" });
});

test("busy, and ready again at once: it is asked again after a second, and not without a pause", async () => {
  const { asked, advance } = await startAsking((count) => {
    if (count === 3) {
      throw new Error("The connection broke");
    }

    if (count === 6) {
      return { status: "submitted" };
    }

    return { status: "busy", after: "0s" };
  });

  await advance("1m");

  expect(asked.map(({ minute }) => Math.round(minute * 60))).toEqual([
    0, 1, 2,
    // Half a minute after the doubt.
    32, 33, 34,
  ]);
});

test("nobody heard back, and the vault needs twenty seconds to open the code: the provider forgets the key in that time, so it is not asked again", async () => {
  const clock = new HeldClock(noon);
  const asked: number[] = [];
  let opening = 0;

  const post = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    secrets: "allowed",
    idempotent: "1m",
    send: async () => {
      asked.push((clock.now() - noon.getTime()) / 1000);

      throw new Error("The connection broke");
    },
  });

  const own = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [
      plugin({ name: "listening", after: () => {} }),
      secrets({
        seal: async (plain) => plain,
        open: async (sealed) => {
          clock.moveTo(clock.now() + opening);

          return sealed;
        },
      }),
    ],
    mode: "live",
  });

  const code = own.notification({
    ...hello,
    data: { n: z.number(), code: secret(z.string()) },
    channels: { post: { content: ({ code }) => ({ title: code }) } },
  });

  const { notify, advance } = startWorld(own.serve({ a: { code } }), {
    clock,
    people: { user: [toPostUser(bob.id)] },
    isLive: true,
  });

  await notify.a.code({ to: bob, n: 1, code: "123" }, none);
  await advance("0s");

  // The worker is late. The key is remembered for a minute, and a tenth of it is a margin.
  opening = 20_000;
  clock.moveTo(noon.getTime() + 50_000);
  await advance("1h");

  const [found] = await notify.a.code.explain({ to: bob, n: 1 });

  expect(asked).toEqual([0]);
  expect(found?.channels.post.at(-1)?.outcome).toEqual({
    status: "indeterminate",
    reason: "crashed",
  });
});
