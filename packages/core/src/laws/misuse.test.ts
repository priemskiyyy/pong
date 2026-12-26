import { entity, memory, Pong, preferences, secret, secrets } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { bob, chair, none, noon, ops } from "src/laws/people.fixture";
import { pretend } from "src/laws/pretend.fixture";
import { createPost, postPeople, toPostUser } from "src/laws/small.fixture";
import { UserId } from "src/sample/ids/UserId";
import { served } from "src/sample/server";
import { createTestPong } from "src/testing/createTestPong";
import type { Store } from "src/types/Store";
import { PongError } from "src/utils/PongError";
import { expect, test } from "vitest";
import { z } from "zod";

const start = () => {
  const { post } = createPost();
  const { post: other } = createPost();

  const own = new Pong({
    store: memory(),
    channels: { post, other },
    people: postPeople,
    plugins: [
      preferences(),
      secrets({
        seal: async (plain) => plain,
        open: async (sealed) => sealed,
      }),
    ],
    mode: "live",
  });

  const room = entity({
    id: z.string(),
    load: async (ids: string[]) => ids.map((id) => ({ id })),
  });

  const chat = own.notification({
    ...hello,
    data: { n: z.number(), room },
    channels: { post: "now" },
  });

  const code = own.notification({
    ...hello,
    kind: "urgent",
    data: { n: z.number(), digits: secret(z.string()) },
    channels: { post: "now" },
  });

  const twins = own.notification({
    ...hello,
    unique: () => pretend(undefined),
    channels: { post: "now" },
  });

  return createTestPong(own.serve({ a: { chat, code, twins } }), {
    now: noon,
    people: { user: [toPostUser(bob.id)] },
  });
};

type Town = ReturnType<typeof start>;

/** All of them compile only because they lie about their types. That is what JavaScript does. */
const cases: { name: string; run: (town: Town) => unknown; message: string }[] =
  [
    {
      name: "a send without tx",
      run: ({ notify }) =>
        notify.a.chat({ to: bob, n: 1, room: { id: "r" } }, pretend({})),
      message: "tx is missing",
    },
    {
      name: "a time that is none",
      run: ({ notify }) =>
        notify.a.chat(
          { to: bob, n: 1, room: { id: "r" } },
          { ...none, at: new Date("tomorrow") },
        ),
      message: "at is no date",
    },
    {
      name: "what Go and .NET write for no time",
      run: ({ notify }) =>
        notify.a.chat(
          { to: bob, n: 1, room: { id: "r" } },
          { ...none, at: new Date("0001-01-01T00:00:00Z") },
        ),
      message: "at is more than a hundred years away",
    },
    {
      name: "a time that no database keeps",
      run: ({ notify }) =>
        notify.a.chat(
          { to: bob, n: 1, room: { id: "r" } },
          { ...none, at: new Date(8.64e15) },
        ),
      message: "at is more than a hundred years away",
    },
    {
      name: "the day that others write for no day",
      run: ({ notify }) =>
        notify.a.chat(
          { to: bob, n: 1, room: { id: "r" } },
          { ...none, at: { on: "0001-01-01", time: "09:00" } },
        ),
      message: "at is more than a hundred years away",
    },
    {
      name: "a day without a time",
      run: ({ notify }) =>
        notify.a.chat(
          { to: bob, n: 1, room: { id: "r" } },
          { ...none, at: pretend({ on: "2026-03-03" }) },
        ),
      message: '"undefined" is not a time of the day',
    },
    {
      name: "a channel that it does not use",
      run: ({ notify }) =>
        notify.a.chat(
          { to: bob, n: 1, room: { id: "r" } },
          { ...none, only: pretend<["post"]>(["other"]) },
        ),
      message: "only takes channels of this notification: post",
    },
    {
      name: "no channel at all",
      run: ({ notify }) =>
        notify.a.chat(
          { to: bob, n: 1, room: { id: "r" } },
          { ...none, only: pretend<["post"]>([]) },
        ),
      message: "only takes channels of this notification: post",
    },
    {
      name: "somebody without an id",
      run: ({ notify }) =>
        notify.a.chat(
          { to: pretend<typeof bob>({}), n: 1, room: { id: "r" } },
          none,
        ),
      message: "This user has no id",
    },
    {
      name: "somebody with an id that no index of a database keeps",
      run: ({ notify }) =>
        notify.a.chat(
          {
            to: { id: UserId.parse("b".repeat(500)) },
            n: 1,
            room: { id: "r" },
          },
          none,
        ),
      message: "The id of this user has more than 500 characters",
    },
    {
      name: "a room without an id",
      run: ({ notify }) =>
        notify.a.chat({ to: bob, n: 1, room: pretend({}) }, none),
      message: "room",
    },
    {
      name: "data that no database keeps",
      run: ({ notify }) =>
        notify.a.chat(
          { to: bob, n: pretend(() => 1), room: { id: "r" } },
          none,
        ),
      message: "n waits in a database, so it must be plain data",
    },
    {
      name: "a secret that does not fit",
      run: ({ notify }) =>
        notify.a.code({ to: bob, n: 1, digits: pretend(42) }, none),
      message: "digits",
    },
    {
      name: "unique returns nothing",
      run: ({ notify }) => notify.a.twins({ to: bob, n: 1 }, none),
      message: "unique returned nothing that could be compared",
    },
    {
      name: "cancel without saying what",
      run: ({ notify }) =>
        notify.a.chat.cancel(pretend<{ to: typeof bob; n: number }>({})),
      message: "Say which a.chat is meant",
    },
    {
      name: "seen with a value that somebody forgot",
      run: ({ notify }) =>
        notify.a.chat.seen({ to: bob, n: pretend<number>(undefined) }),
      message: "n is undefined. Leave it out to mean any",
    },
    {
      name: "found by a secret",
      run: ({ notify }) =>
        notify.a.code.explain(pretend({ to: bob, n: 1, digits: "42" })),
      message: 'Nothing can be found by "digits"',
    },
    {
      name: "switch off a channel that does not exist",
      run: ({ notify }) =>
        notify.a.chat.prefer({ to: bob, channels: pretend({ fax: false }) }),
      message: "Switch these channels on or off, with true or false: post",
    },
    {
      name: "switch off with a word",
      run: ({ person }) =>
        person({ user: bob }).prefer({ post: pretend("off") }),
      message:
        "Switch these channels on or off, with true or false: post, other",
    },
    {
      name: "two people at once",
      run: ({ person }) =>
        person(pretend<{ user: typeof bob }>({ user: bob, team: bob })),
      message: "A person is named by one kind",
    },
    {
      name: "nobody",
      run: ({ person }) =>
        person(pretend<{ user: typeof bob }>({ user: undefined })),
      message: "A person is named by one kind",
    },
  ];

test.each(cases)(
  "$name: refused, and nothing is sent",
  async ({ run, message }) => {
    const town = start();

    const error = await Promise.resolve()
      .then(() => run(town))
      .then(
        () => null,
        (thrown: unknown) => thrown,
      );

    expect(error).toBeInstanceOf(PongError);
    expect(`${error}`).toContain(message);
    await town.advance("1d");
    expect(town.outbox.post).toEqual([]);
  },
);

test("a test that forgot its people hears so, instead of a quiet 'gone'", async () => {
  const { notify, advance } = createTestPong(served, {
    now: noon,
    people: { user: [bob] },
  });

  await notify.orders.paymentFailed(
    { to: ops, payment: { id: "p1" }, order: chair },
    none,
  );

  await expect(advance("0m")).rejects.toThrow(
    'This test has no people of the kind "team"',
  );
});

test("the transaction of a database can be a function, like that of postgres.js", async () => {
  const { transaction } = memory()["~pong"];
  const { post } = createPost();

  const store: Store<() => string> = {
    "~pong": {
      type: "store",
      transaction,
      join: (tx) => {
        throw new Error(`Joined ${tx()}`);
      },
      history: null,
    },
  };

  const app = new Pong({
    store,
    channels: { post },
    people: postPeople,
    plugins: [],
    mode: "live",
  });

  const note = app.notification({ ...hello, channels: { post: "now" } });
  const { notify } = app.serve({ a: { note } });

  await expect(
    notify.a.note({ to: bob, n: 1 }, { tx: () => "it" }),
  ).rejects.toThrow("Joined it");
});
