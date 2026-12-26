import {
  channel,
  consent,
  limits,
  memory,
  plugin,
  Pong,
  preferences,
  quietHours,
  secret,
  secrets,
} from "src/index";
import { hello } from "src/laws/hello.fixture";
import { pretend } from "src/laws/pretend.fixture";
import { createPost, postPeople } from "src/laws/small.fixture";
import { pong } from "src/sample/pong";
import type { Plugin } from "src/types/Plugin";
import { PongError } from "src/utils/PongError";
import { expect, test } from "vitest";
import { z } from "zod";

/** An app with this one notification. The types would refuse most of them. */
const serve = (definition: object, plugins: Plugin[] = []): unknown => {
  const { post } = createPost();
  const { post: other } = createPost();

  const own = new Pong({
    store: memory(),
    channels: { post, other },
    people: postPeople,
    plugins,
    mode: "live",
  });

  const x = own.notification(
    pretend<never>({ ...hello, channels: { post: "now" }, ...definition }),
  );

  return own.serve(pretend<never>({ a: { x } }));
};

/** A `PongError` with a code, and never another one on the way. */
const catchError = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    if (error instanceof PongError) {
      return { code: error.code, message: error.message };
    }

    throw error;
  }

  return null;
};

test("nothing is wrong: it is served", () => {
  expect(catchError(() => serve({}))).toBeNull();
});

const cases: { definition: object; message: string }[] = [
  {
    definition: { to: "team" },
    message: 'a.x goes to "team", and there is no people.team',
  },
  {
    definition: { kind: "news" },
    message: "a.x is news. Add consent() to plugins",
  },
  { definition: { channels: {} }, message: "a.x has no channel" },
  {
    definition: { channels: { fax: "now" } },
    message: 'a.x uses "fax", and there is no such channel',
  },
  {
    definition: { channels: { post: { unless: "other" } } },
    message: 'a.x: post waits for "other", which it does not use',
  },
  {
    definition: { channels: { post: { default: "off" } } },
    message: "a.x: post is off by default. Add preferences() to plugins",
  },
  {
    definition: { limit: { max: 0, within: "1h" } },
    message: "a.x has a limit that lets nothing through",
  },
  {
    definition: { limit: { max: 5, within: "0s" } },
    message: "a.x has a limit that lets everything through",
  },
  {
    definition: { expires: "0s" },
    message: "a.x expires at once, so it would never be sent",
  },
  {
    definition: { group: { by: () => "all", within: "0m" } },
    message: "a.x has a group that collects nothing",
  },
  {
    definition: { data: { all: z.string() } },
    message: 'a.x cannot have a field "all": that is a word of Pong',
  },
  {
    definition: { data: { now: z.string() } },
    message: 'a.x cannot have a field "now": that is a word of Pong',
  },
  {
    definition: { data: { digits: secret(z.string()) } },
    message: "a.x has a secret. Add secrets() to plugins",
  },
  {
    definition: { data: { n: "number" } },
    message: '"n" needs a schema that speaks Standard Schema',
  },
  {
    // What two files that import each other leave behind.
    definition: { data: { room: undefined } },
    message: '"room" needs a schema that speaks Standard Schema',
  },
  {
    definition: { expires: "soon" },
    message: '"soon" is not a duration',
  },
  {
    definition: { expires: "99999999d" },
    message: '"99999999d" is longer than a hundred years',
  },
];

test.each(cases)("refused before anybody waits for it: $message", (wrong) => {
  const error = catchError(() => serve(wrong.definition));

  expect(error?.code).toBe("INVALID_CONFIGURATION");
  expect(error?.message).toContain(wrong.message);
});

test("two channels that wait for each other are refused right where they are written", () => {
  const error = catchError(() =>
    pong.notification({
      ...hello,
      channels: {
        inbox: "now",
        push: { unless: "email" },
        email: { unless: "push" },
      },
    }),
  );

  expect(error).toEqual({
    code: "INVALID_CONFIGURATION",
    message:
      "Channels that wait for each other never go: push -> email -> push",
  });
});

test("each plugin unlocks what it is for", () => {
  const url = "https://app.example/unsubscribe";

  const vault = {
    seal: async (plain: string) => plain,
    open: async (sealed: string) => sealed,
  };

  expect(
    catchError(() => {
      serve({ kind: "news" }, [consent({ url })]);
      serve({ channels: { post: { default: "off" } } }, [preferences()]);
      serve({ data: { digits: secret(z.string()) } }, [secrets(vault)]);
    }),
  ).toBeNull();
});

test("names that would be mixed up", () => {
  const { post } = createPost();

  const create = (plugins: Plugin[]) =>
    new Pong({
      store: memory(),
      channels: { post },
      people: postPeople,
      plugins,
      mode: "live",
    });

  const own = create([]);
  const x = own.notification({ ...hello, channels: { post: "now" } });
  const same = () => plugin({ name: "same", after: () => {} });

  const messages = [
    () => create([same(), same()]),
    () =>
      new Pong({
        store: memory(),
        channels: { post },
        people: { "org:admin": postPeople.user },
        plugins: [],
        mode: "live",
      }),
    () => own.serve({ "a.b": { x } }),
    () => own.serve({ a: { "b.x": x } }),
    () => own.serve(pretend<never>({ x })),
    () => own.serve(pretend<never>({ a: { x: () => null } })),
    () => own.serve(pretend<never>({ a: { x: same() } })),
    () => own.serve(pretend<never>({ a: null })),
    () => own.serve({ a: { x } }, pretend({ renamed: { "a.x": "a.x" } })),
    () => own.serve({ a: { x } }, pretend({ renamed: { "a.w": "a.v" } })),
  ].map((run) => catchError(run)?.message);

  expect(messages).toEqual([
    'Two plugins have the name "same"',
    'A kind of person cannot have a colon in its name: "org:admin"',
    "A name cannot have a dot in it: a.b.x",
    "A name cannot have a dot in it: a.b.x",
    "x is a notification without a feature. Write { chat: { x } }",
    "a.x is not a notification. pong.notification() makes one",
    "a.x is not a notification. pong.notification() makes one",
    "a is not a feature. It holds notifications by name, such as { a: { invited } }",
    "a.x is renamed, and still served",
    "a.w is renamed to a.v, and nobody serves that",
  ]);
});

test("a batch that nobody fits in is refused at once", () => {
  const createChannel = (max: number) =>
    channel({
      address: z.string(),
      content: ({ title }) => ({ title }),
      send: async () => ({ status: "submitted" }),
      batch: { max, send: async () => [] },
    });

  for (const max of [0, -1, 1.5, Number.NaN, Infinity]) {
    expect(catchError(() => createChannel(max))?.message).toBe(
      `A batch of ${max} makes no sense. Write a whole number, at least 1`,
    );
  }

  expect(() => createChannel(1)).not.toThrow();
});

test("a number, a rate or a time of the day that makes no sense is refused at once, and not at night", () => {
  const createChannel = (total: string) =>
    channel({
      address: z.string(),
      content: ({ title }) => ({ title }),
      rate: { total: pretend(total) },
      send: async () => ({ status: "submitted" }),
    });

  const messages = [
    () => createChannel("0/s"),
    () => createChannel("10/day"),
    () => quietHours({ from: pretend("25:00"), until: "08:00" }),
    () => quietHours({ from: "22:00", until: pretend("7:5") }),
    () => limits({ max: 0, within: "1h" }),
    () => limits({ max: pretend("many"), within: "1h" }),
    () => limits({ max: 1, within: "0m" }),
    () => limits({ max: 1, within: pretend("day") }),
    () => consent({ url: "https://" }),
    () => consent({ url: "https:// app.example/leave" }),
    () => consent({ url: pretend("app.example/leave") }),
    () => consent({ url: pretend("http://app.example/leave") }),
  ].map((run) => catchError(run)?.message);

  expect(messages).toEqual([
    expect.stringContaining('"0/s" is not a rate'),
    expect.stringContaining('"10/day" is not a rate'),
    expect.stringContaining('"25:00" is not a time of the day'),
    expect.stringContaining('"7:5" is not a time of the day'),
    "limits() with this max lets nothing through",
    "limits() with this max lets nothing through",
    "limits() with this within lets everything through",
    expect.stringContaining('"day" is not a duration'),
    'consent() needs a link that starts with https://, and not "https://"',
    'consent() needs a link that starts with https://, and not "https:// app.example/leave"',
    'consent() needs a link that starts with https://, and not "app.example/leave"',
    'consent() needs a link that starts with https://, and not "http://app.example/leave"',
  ]);
});
