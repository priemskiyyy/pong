import { runInNewContext } from "node:vm";
import { HeldClock } from "src/engine/time/HeldClock";
import {
  channel,
  entity,
  memory,
  plugin,
  Pong,
  secret,
  secrets,
} from "src/index";
import { hello } from "src/laws/hello.fixture";
import { bob, none, noon } from "src/laws/people.fixture";
import { pretend } from "src/laws/pretend.fixture";
import { createPost, postPeople, toPostUser } from "src/laws/small.fixture";
import type { UserId } from "src/sample/ids/UserId";
import { startWorld } from "src/testing/startWorld";
import type { Answer } from "src/types/Answer";
import type { Confirms } from "src/types/Confirms";
import type { Decision } from "src/types/Decision";
import { expect, test } from "vitest";
import { z } from "zod";

/** The code that an app brings along. */
type Code = {
  content: typeof hello.content;
  convert: (words: { title: string }) => { title: string };
  before: () => Decision;
  open: (sealed: string) => Promise<string>;
  send: () => Promise<Answer>;
  people: () => Promise<ReturnType<typeof toPostUser>[]>;
  confirms: Confirms;
};

/** Sends one code with this piece replaced, and says what became of it. */
const sendWith = async (replaced: Partial<Code>) => {
  const heard: string[] = [];
  const sent: string[] = [];

  const code: Code = {
    content: hello.content,
    convert: ({ title }) => ({ title }),
    before: () => ({ status: "go" }),
    open: async (sealed) => sealed,
    send: async () => ({ status: "submitted" }),
    people: async () => [toPostUser(bob.id)],
    confirms: "never",
    ...replaced,
  };

  const post = channel({
    address: z.string(),
    secrets: "allowed",
    confirms: code.confirms,
    content: (words) => code.convert(words),
    send: async ({ key }) => {
      sent.push(key);

      return code.send();
    },
  });

  const own = new Pong({
    store: memory(),
    channels: { post },
    people: { user: () => code.people() },
    plugins: [
      plugin({ name: "own", before: () => code.before() }),
      plugin({
        name: "listening",
        after: (event) => {
          if (event.type === "threw") {
            heard.push(`${event.error}`);
          }
        },
      }),
      secrets({
        seal: async (plain) => plain,
        open: (sealed) => code.open(sealed),
      }),
    ],
    mode: "live",
  });

  const shared = { ...hello, content: () => code.content() };

  const plain = own.notification({
    ...shared,
    channels: { post: "now" },
    expires: "1h",
  });

  const hidden = own.notification({
    ...shared,
    kind: "urgent",
    data: { digits: secret(z.string()) },
    channels: { post: { content: ({ digits }) => ({ title: digits }) } },
  });

  const { notify, advance } = startWorld(own.serve({ a: { plain, hidden } }), {
    clock: new HeldClock(noon),
    people: { user: await code.people() },
    isLive: true,
  });

  if (replaced.open === undefined) {
    await notify.a.plain({ to: bob, n: 1 }, none);
  } else {
    await notify.a.hidden({ to: bob, digits: "123456" }, none);
  }

  await advance("2d");

  const found = await Promise.all([
    notify.a.plain.explain({ to: bob, n: 1 }),
    notify.a.hidden.explain({ to: bob }),
  ]);

  return {
    sent: sent.length,
    heard: [...new Set(heard)],
    outcome: found.flat()[0]?.channels.post.at(-1)?.outcome,
  };
};

test("nothing is wrong: it is sent", async () => {
  for (const replaced of [{}, { open: async (sealed: string) => sealed }]) {
    expect(await sendWith(replaced)).toMatchObject({
      sent: 1,
      heard: [],
      outcome: { status: "submitted" },
    });
  }
});

test("what comes from another realm is what it is: it is sent", async () => {
  const words = pretend<{ title: string }>(
    runInNewContext('({ title: "Hello" })'),
  );

  const until = pretend<Date>(runInNewContext("new Date(0)"));

  for (const replaced of [
    { convert: () => words },
    { before: () => pretend<Decision>({ status: "wait", until }) },
  ]) {
    expect(await sendWith(replaced)).toMatchObject({
      sent: 1,
      heard: [],
      outcome: { status: "submitted" },
    });
  }
});

const threw: { name: string; replaced: Partial<Code>; error: string }[] = [
  {
    name: "content returns nothing",
    replaced: { content: () => pretend(undefined) },
    error: "content of a.plain has to return { title, text, opens }",
  },
  {
    name: "content opens nothing",
    replaced: { content: () => pretend({ title: "Hello", text: "" }) },
    error: "opens comes from pages() or link()",
  },
  {
    name: "a channel makes something that no database keeps",
    replaced: { convert: () => pretend({ title: () => "Hello" }) },
    error: "[object Function] is not plain data",
  },
  {
    name: "a secret comes back as something else",
    replaced: { open: async () => "42" },
    error: "The stored secret digits does not fit any more",
  },
  {
    name: "a secret cannot be opened",
    replaced: {
      open: async () => {
        throw new Error("No key");
      },
    },
    error: "No key",
  },
];

test.each(threw)(
  "$name: nothing is sent, you hear what is wrong, and after four tries it is given up",
  async ({ replaced, error }) => {
    const { sent, heard, outcome } = await sendWith(replaced);

    expect(sent).toBe(0);
    expect(heard).toEqual([expect.stringContaining(error)]);
    expect(outcome).toEqual({ status: "failed", reason: "threw" });
  },
);

const undecided: typeof threw = [
  {
    name: "a plugin has a typo",
    replaced: { before: () => pretend({ status: "dorp" }) },
    error: 'The plugin "own" has to answer',
  },
  {
    name: "a plugin waits for no date",
    replaced: { before: () => ({ status: "wait", until: new Date("?") }) },
    error: 'The plugin "own" has to answer',
  },
  {
    name: "a plugin says nothing",
    replaced: { before: () => pretend(undefined) },
    error: 'The plugin "own" has to answer',
  },
  {
    name: "somebody has no zone, so nobody can say when it is night",
    replaced: {
      people: async () => pretend([{ id: bob.id, addresses: { post: "" } }]),
    },
    error: "people.user has to return { id, locale, zone, addresses }",
  },
];

test.each(undecided)(
  "$name: nothing is sent, you hear what is wrong, and it is tried until it expires",
  async ({ replaced, error }) => {
    const { sent, heard, outcome } = await sendWith(replaced);

    expect(sent).toBe(0);
    expect(heard).toEqual([expect.stringContaining(error)]);
    expect(outcome).toEqual({ status: "dropped", by: "expired" });
  },
);

test.each([
  { name: "nothing", answer: undefined },
  { name: "a typo", answer: { status: "sent" } },
  { name: "an id that is no text", answer: { status: "submitted", id: 7 } },
  { name: "a no without a reason", answer: { status: "rejected" } },
])(
  "a provider answers $name: nobody knows, so it is not sent again",
  async ({ answer }) => {
    const { sent, heard, outcome } = await sendWith({
      send: async () => pretend(answer),
    });

    expect(sent).toBe(1);
    expect(heard).toEqual([
      expect.stringContaining('send of the channel "post" has to answer'),
    ]);
    expect(outcome).toEqual({ status: "indeterminate", reason: "crashed" });
  },
);

test("a channel waits for a webhook, and nobody gave it an id: it was sent, and you hear that nobody can confirm it", async () => {
  const { heard, outcome } = await sendWith({ confirms: "webhook" });

  expect(outcome).toEqual({ status: "submitted", id: null });
  expect(heard).toEqual([
    expect.stringContaining(
      'send of the channel "post" answered without an id',
    ),
  ]);
});

test("a zero byte and half an emoji, wherever text can stand: it is sent once, and explain finds it", async () => {
  // What is left of a text that somebody cut after 14 characters.
  const text = "Zero \0, happy \u{1F642}".slice(0, 15);

  const { post, received } = createPost();

  const own = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [],
    mode: "live",
  });

  const note = own.notification({
    ...hello,
    data: { text: z.string() },
    channels: { post: "now" },
    group: { by: ({ text }) => text, within: "1m" },
    unique: ({ text }) => text,
    content: ({ text }) => ({ ...hello.content(), title: text }),
  });

  const { notify, advance } = startWorld(own.serve({ a: { note } }), {
    clock: new HeldClock(noon),
    people: { user: [toPostUser(bob.id)] },
    isLive: true,
  });

  await notify.a.note({ to: bob, text }, none);

  const second = await notify.a.note({ to: bob, text }, none);

  await advance("1h");

  const found = await notify.a.note.explain({ to: bob, text });

  expect(text).toBe("Zero \0, happy \ud83d");
  expect(second.status).toBe("duplicate");
  expect(found.map(({ channels }) => channels.post.at(-1)?.outcome)).toEqual([
    { status: "submitted", id: null },
  ]);
  expect(received).toHaveLength(1);
});

test("load returns no list: you hear which one, and not what JavaScript thinks of it", async () => {
  const room = entity({
    id: z.string(),
    load: async () => pretend<{ id: string }[]>(undefined),
  });

  const heard: string[] = [];

  const own = new Pong({
    store: memory(),
    channels: { post: createPost().post },
    people: postPeople,
    plugins: [
      plugin({
        name: "listening",
        after: (event) => {
          if (event.type === "threw") {
            heard.push(`${event.error}`);
          }
        },
      }),
    ],
    mode: "live",
  });

  const invited = own.notification({
    ...hello,
    data: { room },
    channels: { post: "now" },
  });

  const { notify, advance } = startWorld(own.serve({ a: { invited } }), {
    clock: new HeldClock(noon),
    people: { user: [toPostUser(bob.id)] },
    isLive: true,
  });

  await notify.a.invited({ to: bob, room: { id: "r1" } }, none);
  await advance("2d");

  expect([...new Set(heard)]).toEqual([
    "TypeError: load of room has to return a list",
  ]);
});

test("people returns no list: whoever sends hears which one", async () => {
  const own = new Pong({
    store: memory(),
    channels: { post: createPost().post },
    people: {
      user: async (ids: UserId[]) =>
        pretend<ReturnType<typeof toPostUser>[]>(ids[0]),
    },
    plugins: [],
    mode: "live",
  });

  const plain = own.notification({ ...hello, channels: { post: "now" } });
  const { notify } = own.serve({ a: { plain } });

  await expect(
    notify.a.plain({ to: bob, n: 1 }, { tx: "none", at: { next: "09:00" } }),
  ).rejects.toThrow("people.user has to return a list");
});
