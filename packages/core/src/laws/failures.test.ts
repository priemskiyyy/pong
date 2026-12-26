import { createServer } from "node:http";
import { HeldClock } from "src/engine/time/HeldClock";
import {
  channel,
  link,
  memory,
  plugin,
  Pong,
  secret,
  secrets,
} from "src/index";
import { hello } from "src/laws/hello.fixture";
import { bob, design, none, noon, toMessage } from "src/laws/people.fixture";
import { createPost, postPeople, toPostUser } from "src/laws/small.fixture";
import { start } from "src/laws/start.fixture";
import { app } from "src/sample/pong";
import { createTestPong } from "src/testing/createTestPong";
import { startWorld } from "src/testing/startWorld";
import { expect, test } from "vitest";
import { z } from "zod";

const listening = plugin({ name: "listening", after: () => {} });

test("a crash after a push: never twice. After an email: tried again, still once", async () => {
  const { notify, advance, outbox, next } = start();

  next.push("crash-after-submit");
  next.email("crash-after-submit");
  await notify.chat.newMessage(
    { to: bob, message: toMessage("m1"), room: design },
    none,
  );
  await advance("3h");

  expect(outbox.push).toHaveLength(1);
  expect(outbox.email).toHaveLength(1);

  const [found] = await notify.chat.newMessage.explain({
    to: bob,
    message: toMessage("m1"),
  });

  expect(found?.channels.push.at(-1)?.outcome).toEqual({
    status: "indeterminate",
    reason: "crashed",
  });
  expect(found?.channels.email.at(-1)?.outcome).toMatchObject({
    status: "submitted",
  });
});

test(
  "a real HTTP provider that is slow, busy, broken and forgetful: every email arrives exactly once",
  { timeout: 60_000 },
  async () => {
    const known = new Map<string, string>();
    const arrived: string[] = [];
    let calls = 0;

    const server = createServer((request, response) => {
      const chunks: Buffer[] = [];

      const answer = (status: number) => response.writeHead(status).end();

      request.on("data", (chunk: Buffer) => chunks.push(chunk));
      request.on("end", () => {
        const key = `${request.headers["idempotency-key"]}`;
        const body = Buffer.concat(chunks).toString();
        const turn = calls % 6;

        calls += 1;

        if (turn === 1) {
          answer(429);

          return;
        }

        if (turn === 2) {
          answer(503);

          return;
        }

        const before = known.get(key);

        if (before !== undefined) {
          answer(before === body ? 200 : 409);

          return;
        }

        known.set(key, body);
        arrived.push(body);

        if (turn === 3) {
          setTimeout(() => answer(200), 150);

          return;
        }

        answer(turn === 4 ? 500 : 200);
      });
    });

    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", resolve);
    });

    const address = server.address();

    if (address === null || typeof address === "string") {
      throw new Error("The server has no port");
    }

    const post = channel({
      address: z.string(),
      content: ({ title }) => ({ title }),
      idempotent: "24h",
      send: async ({ key, content, signal }) => {
        const { ok, status } = await fetch(`http://127.0.0.1:${address.port}`, {
          method: "POST",
          headers: { "idempotency-key": key },
          body: JSON.stringify(content),
          signal,
        });

        if (ok) {
          return { status: "submitted" };
        }

        if (status === 429) {
          return { status: "busy" };
        }

        if (status < 500) {
          return { status: "rejected", reason: "refused" };
        }

        throw new Error("unknown");
      },
    });

    const live = new Pong({
      store: memory(),
      channels: { post },
      people: postPeople,
      plugins: [listening],
      mode: "live",
    });

    // It changes between two tries. The stored email must not.
    let version = 0;

    const posted = live.notification({
      ...hello,
      channels: { post: "now" },
      content: ({ n }) => {
        version += 1;

        return {
          title: `${n} v${version}`,
          text: "",
          opens: link("https://acme.com"),
        };
      },
    });

    const { notify, advance } = startWorld(live.serve({ a: { posted } }), {
      clock: new HeldClock(noon),
      people: { user: [toPostUser(bob.id)] },
      isLive: true,
      patience: 100,
    });

    const numbers = Array.from({ length: 60 }, (_, n) => n);

    for (const n of numbers) {
      await notify.a.posted({ to: bob, n }, none);
    }

    await advance("6h");
    server.closeAllConnections();
    server.close();

    const titles = arrived.map((body) =>
      z.object({ title: z.string() }).parse(JSON.parse(body)),
    );

    expect(
      titles
        .map(({ title }) => Number(title.split(" ")[0]))
        .sort((one, other) => one - other),
    ).toEqual(numbers);
    expect(calls).toBeGreaterThan(90);

    for (const n of numbers) {
      const [found] = await notify.a.posted.explain({ to: bob, n });

      expect(found?.channels.post.at(-1)?.outcome.status).toBe("submitted");
    }
  },
);

test("your own code throws: tried again, then given up, and you hear about it every time", async () => {
  const heard: string[] = [];
  const { post } = createPost();

  const tell = plugin({
    name: "tell",
    after: (event) => {
      if (event.type === "threw") {
        heard.push(`${event.error}`);
      }
    },
  });

  const loud = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [tell],
    mode: "live",
  });

  const broken = loud.notification({
    ...hello,
    channels: { post: "now" },
    content: () => {
      throw new Error("typo");
    },
  });

  const { notify, advance } = createTestPong(loud.serve({ a: { broken } }), {
    now: noon,
    people: { user: [toPostUser(bob.id)] },
  });

  await notify.a.broken({ to: bob, n: 1 }, none);
  await advance("1h");

  expect(heard).toEqual(Array.from({ length: 4 }, () => "Error: typo"));

  const [found] = await notify.a.broken.explain({ to: bob, n: 1 });

  expect(found?.channels.post.at(-1)?.outcome).toEqual({
    status: "failed",
    reason: "threw",
  });
});

test("the phone was off: the provider is told when a call is over", async () => {
  const { post, received } = createPost();

  const phone = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [],
    mode: "live",
  });

  const call = phone.notification({
    ...hello,
    kind: "urgent",
    channels: { post: "now" },
    expires: "30s",
  });

  const { notify, advance } = startWorld(phone.serve({ a: { call } }), {
    clock: new HeldClock(noon),
    people: { user: [toPostUser(bob.id)] },
    isLive: true,
  });

  await notify.a.call({ to: bob, n: 1 }, none);
  await advance("1s");

  expect(received.map(({ expires }) => expires)).toEqual([
    new Date("2026-12-23T12:00:30Z"),
  ]);
});

test("the provider is down: a code is not tried again once it is useless", async () => {
  let calls = 0;

  const post = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    idempotent: "24h",
    send: async () => {
      calls += 1;

      throw new Error("down");
    },
  });

  const down = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [listening],
    mode: "live",
  });

  const code = down.notification({
    ...hello,
    kind: "urgent",
    channels: { post: "now" },
    expires: "10m",
  });

  const { notify, advance } = startWorld(down.serve({ a: { code } }), {
    clock: new HeldClock(noon),
    people: { user: [toPostUser(bob.id)] },
    isLive: true,
  });

  await notify.a.code({ to: bob, n: 1 }, none);
  await advance("10m");

  const during = calls;
  const [found] = await notify.a.code.explain({ to: bob, n: 1 });

  await advance("1d");

  expect(during).toBeGreaterThan(2);
  expect(calls).toBe(during);
  expect(found?.channels.post.at(-1)?.outcome.status).toBe("indeterminate");
});

test("nobody worked for an hour: a code that is useless by then is not sent", async () => {
  const { post } = createPost();
  const clock = new HeldClock(noon);

  const late = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [],
    mode: "live",
  });

  const code = late.notification({
    ...hello,
    kind: "urgent",
    channels: { post: "now" },
    expires: "10m",
  });

  const { notify, advance, outbox } = startWorld(late.serve({ a: { code } }), {
    clock,
    people: { user: [toPostUser(bob.id)] },
  });

  await notify.a.code({ to: bob, n: 1 }, none);
  clock.moveTo(noon.getTime() + 60 * 60_000);
  await advance("1m");

  const [found] = await notify.a.code.explain({ to: bob, n: 1 });

  expect(outbox.post).toEqual([]);
  expect(found?.channels.post.at(-1)?.outcome).toEqual({
    status: "dropped",
    by: "expired",
  });
});

test("a server that was frozen right before the request sends nothing: others may have taken over", async () => {
  const received: string[] = [];
  const clock = new HeldClock(noon);

  const post = channel({
    address: z.string(),
    secrets: "allowed",
    content: ({ title }) => ({ title }),
    send: async ({ key }) => {
      received.push(key);

      return { status: "submitted" };
    },
  });

  const slow = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [
      secrets({
        seal: async (plain) => plain,
        open: async (sealed) => {
          // What it opens last, right before the request, has the address in it.
          if (sealed.includes("address")) {
            clock.moveTo(clock.now() + 5 * 60_000);
          }

          return sealed;
        },
      }),
    ],
    mode: "live",
  });

  const code = slow.notification({
    ...hello,
    kind: "urgent",
    data: { digits: secret(z.string()) },
    channels: { post: { content: ({ digits }) => ({ title: digits }) } },
    expires: "1d",
  });

  const { notify, advance } = startWorld(slow.serve({ a: { code } }), {
    clock,
    people: { user: [toPostUser(bob.id)] },
    isLive: true,
  });

  await notify.a.code({ to: bob, digits: "123456" }, none);
  await advance("1h");

  expect(received).toEqual([]);
});

test("after busy, the words and the key are new. After a doubt, both are the same", async () => {
  const received: { key: string; title: string }[] = [];
  let version = 1;

  const post = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    idempotent: "24h",
    send: async ({ key, content }) => {
      received.push({ key, title: content.title });

      if (received.length === 1) {
        return { status: "busy" };
      }

      if (received.length === 2) {
        throw new Error("down");
      }

      return { status: "submitted" };
    },
  });

  const flaky = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [listening],
    mode: "live",
  });

  const posted = flaky.notification({
    ...hello,
    channels: { post: "now" },
    content: () => {
      const title = `Version ${version}`;

      version += 1;

      return { title, text: "", opens: app.signIn({}) };
    },
  });

  const { notify, advance } = startWorld(flaky.serve({ a: { posted } }), {
    clock: new HeldClock(noon),
    people: { user: [toPostUser(bob.id)] },
    isLive: true,
  });

  await notify.a.posted({ to: bob, n: 1 }, none);
  await advance("1h");

  const [busy, doubt, last] = received;

  expect(received).toHaveLength(3);
  expect(doubt?.title).toBe("Version 2");
  expect(doubt?.key).not.toBe(busy?.key);
  expect(last).toEqual(doubt);
});
