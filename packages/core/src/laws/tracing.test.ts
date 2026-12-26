import { HeldClock } from "src/engine/time/HeldClock";
import { analytics, channel, memory, Pong } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { ann, bob, none, noon } from "src/laws/people.fixture";
import { postPeople, toPostUser } from "src/laws/small.fixture";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import { startWorld } from "src/testing/startWorld";
import type { Answer } from "src/types/Answer";
import type { TracedReply } from "src/types/internal/TracedReply";
import type { TracedRequest } from "src/types/internal/TracedRequest";
import type { Tracing } from "src/types/internal/Tracing";
import type { Plugin } from "src/types/Plugin";
import { afterEach, expect, test, vi } from "vitest";
import { z } from "zod";

afterEach(() => vi.restoreAllMocks());

const anyId: unknown = expect.any(String);

/** So many hours after the beginning. */
const later = (hours: number) => new Date(noon.getTime() + hours * 3_600_000);

/** The trace of a request, by a digit that a test can read. */
const toTrace = (digit: number) =>
  `00-${`${digit}`.repeat(32)}-${`${digit}`.repeat(16)}-01`;

const toPlugin = (name: string, tracing: Tracing): Plugin<string, never> => ({
  "~pong": {
    type: "plugin",
    name,
    implementation: {
      before: null,
      after: null,
      unlocks: null,
      counts: null,
      tracing,
    },
  },
});

/** An app that writes down what a tracer is told, and in which request it is right now. */
const startTraced = ({
  answer = () => ({ status: "submitted" }),
  follow,
  read,
}: {
  answer?: (count: number) => Answer | Error;
} & Partial<Tracing> = {}) => {
  const followed: { request: TracedRequest; replies: TracedReply[] }[] = [];
  const sent: string[] = [];
  const now: { trace: string | null } = { trace: null };

  const writeDown: Tracing["follow"] = async (request, send) => {
    followed.push({ request, replies: await send() });
  };

  const answerOne = (title: string) => {
    sent.push(title);

    return answer(sent.length);
  };

  const answerAlone = async (title: string) => {
    const said = answerOne(title);

    if (said instanceof Error) {
      throw said;
    }

    return said;
  };

  const post = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    send: ({ content }) => answerAlone(content.title),
  });

  const letter = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    idempotent: "1d",
    send: ({ content }) => answerAlone(content.title),
    batch: {
      max: 10,
      send: async ({ messages }) =>
        messages.map(({ content }) => answerOne(content.title)),
    },
  });

  const pong = new Pong({
    store: memory(),
    channels: { post, letter },
    people: {
      user: async (ids: Parameters<typeof postPeople.user>[0]) =>
        ids.map(toReader),
    },
    plugins: [
      toPlugin("tracer", {
        read: read ?? (() => now.trace),
        follow: follow ?? writeDown,
      }),
    ],
    mode: "live",
  });

  const features = {
    a: {
      note: pong.notification({ ...hello, channels: { post: "now" } }),
      digest: pong.notification({
        ...hello,
        group: { by: () => "all", within: "5m" },
        channels: { post: "now" },
        content: ({ count }) => ({ ...hello.content(), title: `${count}` }),
      }),
      letter: pong.notification({ ...hello, channels: { letter: "now" } }),
    },
  };

  const world = startWorld(pong.serve(features), {
    clock: new HeldClock(noon),
    database: new MemoryDatabase(),
    people: { user: [toReader(bob.id), toReader(ann.id)] },
    isLive: true,
  });

  return { ...world, followed, sent, now };
};

const toReader = (id: typeof bob.id) => ({
  ...toPostUser(id),
  addresses: { post: `${id}`, letter: `${id}` },
});

test("a message is handed over an hour later, by somebody else: its request is still known", async () => {
  const { notify, advance, followed, now } = startTraced();

  now.trace = toTrace(1);

  const queued = await notify.a.note({ to: bob, n: 1 }, none);

  now.trace = toTrace(2);
  await advance("1h");

  expect(followed).toEqual([
    {
      request: {
        channel: "post",
        batch: null,
        deliveries: [
          {
            id: anyId,
            notification: { name: "a.note", kind: "activity" },
            messages: [
              { id: "id" in queued ? queued.id : "", trace: toTrace(1) },
            ],
            tries: 0,
            seats: 1,
          },
        ],
      },
      replies: ["submitted"],
    },
  ]);
});

test("a group speaks for several requests: all of them are known, the newest first", async () => {
  const { notify, advance, followed, sent, now } = startTraced();

  for (const n of [1, 2, 3]) {
    now.trace = n === 2 ? null : toTrace(n);
    await notify.a.digest({ to: bob, n }, none);
  }

  await advance("10m");

  expect(sent).toEqual(["3"]);
  expect(
    followed.flatMap(({ request }) =>
      request.deliveries.map(({ messages }) =>
        messages.map(({ trace }) => trace),
      ),
    ),
  ).toEqual([[toTrace(3), null, toTrace(1)]]);
});

test("a batch is one request for several people: it is followed once, with what came of each", async () => {
  const { notify, advance, followed, now } = startTraced({
    answer: (count) => {
      if (count === 2) {
        return { status: "rejected", reason: "refused" };
      }

      return { status: "submitted" };
    },
  });

  now.trace = toTrace(1);
  await notify.a.letter({ to: bob, n: 1 }, none);
  now.trace = toTrace(2);
  await notify.a.letter({ to: ann, n: 1 }, none);
  await advance("0m");

  expect(followed).toHaveLength(1);
  expect(followed[0]?.request.batch).toEqual(expect.any(String));
  expect(
    followed[0]?.request.deliveries.map(({ messages }) => messages[0]?.trace),
  ).toEqual(expect.arrayContaining([toTrace(1), toTrace(2)]));
  expect(followed[0]?.replies).toEqual(["submitted", "rejected"]);
});

test("the provider is busy, and then nobody knows: every request is followed, and still knows where it came from", async () => {
  const { notify, advance, followed, now } = startTraced({
    answer: (count) => {
      if (count === 1) {
        return { status: "busy" };
      }

      if (count === 2 || count === 3) {
        return new Error("The connection broke");
      }

      return { status: "submitted" };
    },
  });

  now.trace = toTrace(1);
  await notify.a.letter({ to: bob, n: 1 }, none);
  now.trace = null;
  await advance("1h");

  expect(
    followed.map(({ request, replies }) => ({
      replies,
      tries: request.deliveries[0]?.tries,
      trace: request.deliveries[0]?.messages[0]?.trace,
    })),
  ).toEqual([
    { replies: ["busy"], tries: 0, trace: toTrace(1) },
    { replies: ["unknown"], tries: 1, trace: toTrace(1) },
    { replies: ["unknown"], tries: 1, trace: toTrace(1) },
    { replies: ["submitted"], tries: 2, trace: toTrace(1) },
  ]);
});

test("a batch counts its doubts, too", async () => {
  const { notify, advance, followed } = startTraced({
    answer: (count) => {
      if (count <= 4) {
        return new Error("The connection broke");
      }

      return { status: "submitted" };
    },
  });

  await notify.a.letter({ to: [bob, ann], n: 1 }, none);
  await advance("1h");

  expect(
    followed.map(({ request, replies }) => ({
      isBatch: request.batch !== null,
      replies,
      tries: request.deliveries.map(({ tries }) => tries),
    })),
  ).toEqual([
    { isBatch: true, replies: ["unknown", "unknown"], tries: [0, 0] },
    { isBatch: true, replies: ["unknown", "unknown"], tries: [1, 1] },
    { isBatch: true, replies: ["submitted", "submitted"], tries: [2, 2] },
  ]);
});

test("the same is sent twice: it stays the message of the first request", async () => {
  const { notify, advance, followed, now } = startTraced();

  now.trace = toTrace(1);
  await notify.a.note({ to: bob, n: 1 }, none);
  now.trace = toTrace(2);
  await notify.a.note({ to: bob, n: 1 }, none);
  await advance("0m");

  expect(followed[0]?.request.deliveries[0]?.messages).toEqual([
    { id: anyId, trace: toTrace(1) },
  ]);
});

test("whoever moves it, or tries it again by hand, is where it comes from now", async () => {
  const { notify, advance, followed, now } = startTraced({
    answer: (count) => {
      if (count === 2) {
        return { status: "rejected", reason: "refused" };
      }

      return { status: "submitted" };
    },
  });

  const readTraces = () =>
    followed.map(({ request }) => request.deliveries[0]?.messages[0]?.trace);

  now.trace = toTrace(1);
  await notify.a.note({ to: bob, n: 1 }, { ...none, at: later(1) });
  now.trace = toTrace(2);
  await notify.a.note({ to: bob, n: 1 }, { ...none, at: later(2) });
  await advance("2h");

  expect(readTraces()).toEqual([toTrace(2)]);

  now.trace = toTrace(3);
  await notify.a.note({ to: ann, n: 1 }, none);
  await advance("0m");
  now.trace = toTrace(4);
  await notify.a.note({ to: ann, n: 1 }, { ...none, only: ["post"] });
  await advance("0m");

  expect(readTraces()).toEqual([toTrace(2), toTrace(3), toTrace(4)]);
});

test("a plan sends nothing, so there is nothing to follow", async () => {
  const { notify, followed } = startTraced();

  await notify.a.note.plan({ to: bob, n: 1 });

  expect(followed).toEqual([]);
});

const careless: { [what: string]: Partial<Tracing> } = {
  "cannot say where it is": {
    read: () => {
      throw new Error("No context");
    },
  },
  "says something that is no trace": { read: () => "\u0000" },
  "throws before it lets the request go": {
    follow: () => {
      throw new Error("No tracer");
    },
  },
  "breaks before it lets the request go": {
    follow: async () => {
      throw new Error("No tracer");
    },
  },
  "never lets the request go": { follow: () => null },
  "lets it go twice": {
    follow: async (_, send) => {
      await Promise.all([send(), send()]);
      await send();
    },
  },
  "lets it go when it is long gone": {
    follow: async (_, send) => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      await send();
    },
  },
  "never comes back": {
    follow: async (_, send) => {
      await send();
      await new Promise(() => {});
    },
  },
};

test.each(Object.entries(careless))(
  "a tracer that %s changes nothing: it goes out once",
  async (_, tracing) => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    const { notify, advance, sent } = startTraced(tracing);

    await notify.a.note({ to: bob, n: 1 }, none);
    await notify.a.letter({ to: [bob, ann], n: 1 }, none);
    await advance("0m");
    await new Promise((resolve) => setTimeout(resolve, 10));
    await advance("1h");

    expect(sent).toEqual(["Hello", "Hello", "Hello"]);
    expect(await notify.a.note.explain({ to: bob, n: 1 })).toHaveLength(1);
  },
);

test("what is no trace is not stored, because a store could refuse it with the whole message", async () => {
  const { notify, advance, followed } = startTraced({
    read: () => "\u0000",
  });

  await notify.a.note({ to: bob, n: 1 }, none);
  await advance("0m");

  expect(followed[0]?.request.deliveries[0]?.messages).toEqual([
    { id: anyId, trace: null },
  ]);
});

test("a tracer that breaks is heard", async () => {
  const heard = vi.spyOn(console, "error").mockImplementation(() => {});

  const { notify, advance } = startTraced(
    careless["throws before it lets the request go"],
  );

  await notify.a.note({ to: bob, n: 1 }, none);
  await advance("0m");

  expect(heard.mock.calls).toEqual([
    ['pong: the plugin "tracer" could not follow a message', expect.any(Error)],
  ]);
});

test("two plugins cannot both follow a message, because only one trace is stored with it", () => {
  const tracing: Tracing = { read: () => null, follow: () => null };

  expect(
    () =>
      new Pong({
        store: memory(),
        channels: {},
        people: postPeople,
        plugins: [
          toPlugin("one", tracing),
          analytics({ track: () => null }),
          toPlugin("two", tracing),
        ],
        mode: "live",
      }),
  ).toThrow('Two plugins follow messages: "one" and "two"');
});
