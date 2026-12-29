import { development } from "src/development";
import { channel, memory, Pong } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { ann, bob, none, noon } from "src/laws/people.fixture";
import { createSignal } from "src/laws/signal.fixture";
import { createPost, postPeople, toPostUser } from "src/laws/small.fixture";
import { waitFor } from "src/laws/waitFor.fixture";
import { createTestPong } from "src/testing/createTestPong";
import { afterEach, expect, test, vi } from "vitest";
import { z } from "zod";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

/** A database that can be away for a while. */
const createStore = () => {
  const inside = memory()["~pong"];
  let isAway = false;

  return {
    store: {
      "~pong": {
        ...inside,
        transaction: async (run) => {
          if (isAway) {
            throw new Error("connect ECONNREFUSED");
          }

          return inside.transaction(run);
        },
      },
    } satisfies ReturnType<typeof memory>,
    leave: () => {
      isAway = true;
    },
    comeBack: () => {
      isAway = false;
    },
  };
};

test("a worker that stays: sends what comes, and stops when the last request is through", async () => {
  const asked = createSignal();
  const answered = createSignal();
  const received: string[] = [];

  const post = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    send: async ({ address }) => {
      received.push(address);
      asked.give();
      await answered.given;

      return { status: "submitted", id: address };
    },
  });

  const app = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [],
    mode: "live",
  });

  const posted = app.notification({ ...hello, channels: { post: "now" } });
  const { notify, worker } = app.serve({ a: { posted } });
  const started = await worker.start();

  if (started.status !== "running") {
    throw started.error;
  }

  await notify.a.posted({ to: bob, n: 1 }, none);
  await asked.given;

  let hasStopped = false;

  const stopping = started.stop().then(() => {
    hasStopped = true;
  });

  await notify.a.posted({ to: ann, n: 1 }, none);
  await new Promise((resolve) => setTimeout(resolve, 20));

  expect(hasStopped).toBe(false);

  answered.give();
  await stopping;

  const [found] = await notify.a.posted.explain({ to: bob, n: 1 });

  expect(found?.channels.post.at(-1)?.outcome).toEqual({
    status: "submitted",
    id: "bob",
  });
  expect(received).toEqual(["bob"]);

  // The next one takes over what is left.
  await worker.run();

  expect(received).toEqual(["bob", "ann"]);
});

test("stopped in the middle of a lot of work: it takes nothing new, and the rest stays for the next one", async () => {
  const received = new Set<number>();
  const asked = createSignal();

  const post = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    send: async ({ content }) => {
      received.add(Number(content.title));
      asked.give();

      return { status: "submitted" };
    },
  });

  const app = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [],
    mode: "live",
  });

  const posted = app.notification({
    ...hello,
    channels: { post: { content: ({ n }) => ({ title: `${n}` }) } },
  });

  const { notify, worker } = app.serve({ a: { posted } });
  const numbers = Array.from({ length: 19 }, (_, index) => index);

  for (const n of numbers) {
    await notify.a.posted({ to: bob, n }, none);
  }

  const started = await worker.start();

  if (started.status !== "running") {
    throw started.error;
  }

  await asked.given;
  await started.stop();

  expect(received.size).toBeLessThan(numbers.length);

  await worker.run();

  expect(received).toEqual(new Set(numbers));
});

test("the database is away: a call says so, and a worker that stays goes on when it is back", async () => {
  const { store, leave, comeBack } = createStore();
  const { post, received } = createPost();
  const heard = vi.spyOn(console, "error").mockImplementation(() => {});

  const app = new Pong({
    store,
    channels: { post },
    people: postPeople,
    plugins: [],
    mode: "live",
  });

  const posted = app.notification({ ...hello, channels: { post: "now" } });
  const { notify, worker } = app.serve({ a: { posted } });

  leave();

  await expect(worker.run()).rejects.toMatchObject({
    code: "STORE_UNAVAILABLE",
  });
  expect(await worker.start()).toMatchObject({
    status: "failed",
    error: { code: "STORE_UNAVAILABLE" },
  });

  comeBack();

  const started = await worker.start();

  leave();
  await waitFor(() => expect(heard).toHaveBeenCalled());
  comeBack();
  await notify.a.posted({ to: bob, n: 1 }, none);
  await waitFor(() => expect(received).toHaveLength(1));

  if (started.status === "running") {
    await started.stop();
  }
});

test("development() does not start in production, and sends nothing anywhere else", async () => {
  const received = vi.fn();
  const heard = vi.spyOn(console, "error").mockImplementation(() => {});

  const post = channel({
    address: z.string(),
    confirms: "webhook",
    content: ({ title }) => ({ title }),
    send: async (message) => {
      received(message);

      return { status: "submitted", id: message.key };
    },
  });

  const app = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [],
    mode: development(),
  });

  const posted = app.notification({ ...hello, channels: { post: "now" } });
  const { notify, worker } = app.serve({ a: { posted } });

  await notify.a.posted({ to: bob, n: 1 }, none);

  vi.stubEnv("NODE_ENV", "production");

  await expect(worker.run()).rejects.toThrow(
    "development() does not run in production",
  );
  expect(await worker.start()).toMatchObject({ status: "failed" });

  vi.stubEnv("NODE_ENV", "development");
  await worker.run();

  const [found] = await notify.a.posted.explain({ to: bob, n: 1 });

  expect(received).not.toHaveBeenCalled();
  expect(heard).not.toHaveBeenCalled();
  expect(found?.channels.post.at(-1)?.outcome.status).toBe("submitted");
});

test("development() sends nothing either when many are due at once and the channel takes them together", async () => {
  const received = vi.fn();

  const post = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    send: async (message) => {
      received(message);

      return { status: "submitted" };
    },
    batch: {
      max: 100,
      send: async ({ messages }) => {
        received(messages);

        return messages.map(() => ({ status: "submitted" }));
      },
    },
  });

  const app = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [],
    mode: development(),
  });

  const posted = app.notification({ ...hello, channels: { post: "now" } });
  const { notify, worker } = app.serve({ a: { posted } });

  await notify.a.posted({ to: [ann, bob], n: 1 }, none);
  await worker.run();

  const [found] = await notify.a.posted.explain({ to: bob, n: 1 });

  expect(received).not.toHaveBeenCalled();
  expect(found?.channels.post.at(-1)?.outcome.status).toBe("submitted");
});

test("one message a minute for each address: the others line up, and a code goes before them", async () => {
  const post = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    rate: { address: "1/min" },
    send: async () => ({ status: "submitted" }),
  });

  const app = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [],
    mode: "live",
  });

  const posted = app.notification({ ...hello, channels: { post: "now" } });

  const code = app.notification({
    ...hello,
    kind: "urgent",
    channels: { post: "now" },
    content: () => ({ ...hello.content(), title: "Code" }),
  });

  const { notify, advance, outbox } = createTestPong(
    app.serve({ a: { posted, code } }),
    { now: noon, people: { user: [toPostUser(bob.id), toPostUser(ann.id)] } },
  );

  for (const n of [1, 2, 3, 4, 5]) {
    await notify.a.posted({ to: [bob, ann], n }, none);
  }

  await advance("30s");
  await notify.a.code({ to: bob, n: 1 }, none);
  await advance("10m");

  const listMinutes = (name: string) =>
    outbox.post.flatMap(({ address, at, content }) => {
      if (address !== name) {
        return [];
      }

      return [`${content.title} ${(at.getTime() - noon.getTime()) / 60_000}`];
    });

  expect(listMinutes("ann")).toEqual([
    "Hello 0",
    "Hello 1",
    "Hello 2",
    "Hello 3",
    "Hello 4",
  ]);
  expect(listMinutes("bob")).toEqual([
    "Hello 0",
    "Code 1",
    "Hello 2",
    "Hello 3",
    "Hello 4",
    "Hello 5",
  ]);

  const [last] = await notify.a.posted.explain({ to: ann, n: 5 });

  // It got a place in the line at once, and was not prepared again for each of the others.
  expect(last?.channels.post.map(({ outcome }) => outcome.status)).toEqual([
    "pending",
    "pending",
    "submitted",
  ]);
});
