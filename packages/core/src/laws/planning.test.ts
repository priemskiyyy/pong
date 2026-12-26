import type { Decision, Explained } from "src/index";
import { plugin } from "src/index";
import {
  ann,
  bob,
  chair,
  design,
  guest,
  noon,
  none,
  ops,
  planned,
  toMessage,
} from "src/laws/people.fixture";
import {
  createGuestbook,
  lunch,
  startGuestbook,
} from "src/laws/planning.fixture";
import { served } from "src/sample/server";
import { createTestPong } from "src/testing";
import type { Outcome } from "src/types/Outcome";
import { expect, test, vi } from "vitest";

type World = ReturnType<typeof startWorld>;
type Step = { at: Date; outcome: Outcome<string> };

const startWorld = (now: Date) =>
  createTestPong(served, {
    now,
    people: {
      user: [
        { ...bob, zone: "Europe/Berlin" },
        { ...ann, addresses: { ...ann.addresses, email: null } },
      ],
      guest: [guest],
      team: [ops],
    },
  });

/** Everything but the id that a provider gave, because a plan has no provider. */
const simplify = ({ at, outcome }: Step) => {
  if (outcome.status === "submitted") {
    return { at, outcome: { status: outcome.status } };
  }

  return { at, outcome };
};

const listSteps = (channels: { [channel: string]: Step | null }) =>
  Object.fromEntries(
    Object.entries(channels).map(([channel, step]) => [
      channel,
      step === null ? null : simplify(step),
    ]),
  );

const listEnds = ([explained]: Explained<string, string>[]) =>
  listSteps(
    Object.fromEntries(
      Object.entries(explained?.channels ?? {}).map(([channel, steps]) => [
        channel,
        steps.at(-1) ?? null,
      ]),
    ),
  );

const message = { to: bob, message: toMessage("m1"), room: design };
const evening = new Date("2026-12-23T21:30:00Z");

const plain = async (): Promise<void> => {};

type Case = {
  name: string;
  now?: Date;
  before?: (world: World) => Promise<unknown>;
  plan: (world: World) => Promise<{
    status: string;
    channels?: { [channel: string]: Step | null };
  }>;
  send: (world: World) => Promise<{ status: string }>;
  explain: (world: World) => Promise<Explained<string, string>[]>;
};

const explainMessage: Case["explain"] = ({ notify }) =>
  notify.chat.newMessage.explain(message);

const cases: Case[] = [
  {
    name: "a message at noon",
    plan: ({ notify }) => notify.chat.newMessage.plan(message),
    send: ({ notify }) => notify.chat.newMessage(message, none),
    explain: explainMessage,
  },
  {
    name: "a message at night waits until the morning of the person",
    now: evening,
    plan: ({ notify }) => notify.chat.newMessage.plan(message),
    send: ({ notify }) => notify.chat.newMessage(message, none),
    explain: explainMessage,
  },
  {
    name: "one that joins a group that waits already",
    before: async ({ notify, advance }) => {
      await notify.chat.newMessage(
        { ...message, message: toMessage("m2") },
        none,
      );
      await advance("1m");
      await notify.chat.newMessage(
        { ...message, message: toMessage("m3") },
        none,
      );
      await advance("30s");
    },
    plan: ({ notify }) => notify.chat.newMessage.plan(message),
    send: ({ notify }) => notify.chat.newMessage(message, none),
    explain: explainMessage,
  },
  {
    name: "the person has switched off push",
    before: ({ person }) => person({ user: bob }).prefer({ push: false }),
    plan: ({ notify }) => notify.chat.newMessage.plan(message),
    send: ({ notify }) => notify.chat.newMessage(message, none),
    explain: explainMessage,
  },
  {
    name: "the person may not see it",
    plan: ({ notify }) =>
      notify.chat.newMessage.plan({ ...message, message: toMessage("hidden") }),
    send: ({ notify }) =>
      notify.chat.newMessage(
        { ...message, message: toMessage("hidden") },
        none,
      ),
    explain: ({ notify }) =>
      notify.chat.newMessage.explain({
        ...message,
        message: toMessage("hidden"),
      }),
  },
  {
    name: "a room that is not there any more",
    plan: ({ notify }) =>
      notify.chat.newMessage.plan({ ...message, message: toMessage("m99") }),
    send: ({ notify }) =>
      notify.chat.newMessage({ ...message, message: toMessage("m99") }, none),
    explain: ({ notify }) =>
      notify.chat.newMessage.explain({ ...message, message: toMessage("m99") }),
  },
  {
    name: "the same one twice",
    before: ({ notify }) => notify.chat.newMessage(message, none),
    plan: ({ notify }) => notify.chat.newMessage.plan(message),
    send: ({ notify }) => notify.chat.newMessage(message, none),
    explain: explainMessage,
  },
  {
    name: "one that was planned moves",
    before: ({ notify }) =>
      notify.chat.newMessage(message, planned("2026-12-24T12:00:00Z")),
    plan: ({ notify }) =>
      notify.chat.newMessage.plan(message, { at: { next: "09:00" } }),
    send: ({ notify }) =>
      notify.chat.newMessage(message, { ...none, at: { next: "09:00" } }),
    explain: explainMessage,
  },
  {
    name: "tomorrow at nine, where the person is",
    plan: ({ notify }) =>
      notify.chat.newMessage.plan(message, {
        at: { on: "2026-12-24", time: "09:00" },
      }),
    send: ({ notify }) =>
      notify.chat.newMessage(message, {
        ...none,
        at: { on: "2026-12-24", time: "09:00" },
      }),
    explain: explainMessage,
  },
  {
    name: "only one channel",
    plan: ({ notify }) =>
      notify.chat.newMessage.plan(message, { only: ["email"] }),
    send: ({ notify }) =>
      notify.chat.newMessage(message, { ...none, only: ["email"] }),
    explain: explainMessage,
  },
  {
    name: "after too many others",
    before: async ({ notify, advance }) => {
      for (let count = 1; count <= 30; count += 1) {
        await notify.orders.changed(
          {
            to: bob,
            order: chair,
            change: { type: "refunded", amount: count },
          },
          none,
        );
      }

      await advance("1m");
    },
    plan: ({ notify }) => notify.chat.newMessage.plan(message),
    send: ({ notify }) => notify.chat.newMessage(message, none),
    explain: explainMessage,
  },
  {
    name: "a code to somebody without an email address",
    plan: ({ notify }) =>
      notify.account.signInCode.plan({
        to: ann,
        attempt: { id: "a1" },
        code: "4711",
      }),
    send: ({ notify }) =>
      notify.account.signInCode(
        { to: ann, attempt: { id: "a1" }, code: "4711" },
        none,
      ),
    explain: ({ notify }) =>
      notify.account.signInCode.explain({ to: ann, attempt: { id: "a1" } }),
  },
  {
    name: "a newsletter that somebody has left",
    before: ({ notify }) =>
      notify.account.issue.prefer({ to: bob, channels: { email: false } }),
    plan: ({ notify }) =>
      notify.account.issue.plan({ to: bob, issue: { number: 1, title: "Hi" } }),
    send: ({ notify }) =>
      notify.account.issue(
        { to: bob, issue: { number: 1, title: "Hi" } },
        none,
      ),
    explain: ({ notify }) =>
      notify.account.issue.explain({
        to: bob,
        issue: { number: 1, title: "Hi" },
      }),
  },
];

test.each(cases)(
  "what a plan says is what happens: $name",
  async ({ now = noon, before = plain, plan, send, explain }) => {
    const world = startWorld(now);

    await before(world);

    const said = await plan(world);
    const answer = await send(world);

    await world.advance("3d");

    expect(said.status).toBe(answer.status);

    if (said.channels === undefined) {
      return;
    }

    expect(listSteps(said.channels)).toEqual(listEnds(await explain(world)));
  },
);

test("a plan names who made it wait, and since when", async () => {
  const { notify } = startWorld(evening);

  expect(await notify.chat.newMessage.plan(message)).toMatchObject({
    status: "queued",
    channels: {
      push: {
        at: new Date("2026-12-24T07:00:00Z"),
        outcome: { status: "submitted" },
        held: { by: "quietHours", since: evening },
      },
      inbox: { at: evening, held: null },
    },
  });
});

test("a plan leaves nothing behind: nothing is sent, written down or reported", async () => {
  const world = startWorld(noon);
  const { notify, advance, outbox } = world;

  await notify.chat.newMessage.plan(message);
  await advance("3d");

  expect(Object.values(outbox).flat()).toEqual([]);
  expect(await notify.chat.newMessage.explain(message)).toEqual([]);
  expect(await notify.chat.newMessage(message, none)).toMatchObject({
    status: "queued",
  });
});

const greet = (title: string) => ({ to: bob, title });

test("what your own code throws is an outcome, as it will be, and the error is printed once", async () => {
  const print = vi.spyOn(console, "error").mockImplementation(() => {});
  const { notify } = createGuestbook();

  await notify.a.worse(greet("Hi"), none);

  expect(await notify.a.broken.plan(greet("Hi"))).toMatchObject({
    status: "queued",
    channels: {
      post: {
        at: new Date("2026-12-23T12:03:00Z"),
        outcome: { status: "failed", reason: "threw" },
      },
    },
  });
  expect(print).toHaveBeenCalledExactlyOnceWith(
    "pong: a.broken on post threw",
    new Error("There is no such room"),
  );
});

test("a plugin that throws makes the answer unknown: the plan throws at once, and asks only once", async () => {
  const before = vi.fn(async (): Promise<Decision> => {
    throw new Error("The flags are not there");
  });

  const { notify } = startGuestbook([plugin({ name: "flags", before })]);

  await expect(notify.a.hello.plan(greet("Hi"))).rejects.toThrow(
    'Nobody knows what would happen to a.hello, because the plugin "flags" threw: The flags are not there',
  );
  expect(before).toHaveBeenCalledTimes(1);
});

test("an error and a hold of another message are not blamed on this one", async () => {
  const print = vi.spyOn(console, "error").mockImplementation(() => {});
  const { notify } = createGuestbook();

  await notify.a.worse(greet("Hi"), none);
  await notify.a.lunch(greet("Soup"), none);

  expect(await notify.a.hello.plan(greet("Hi"), { at: lunch })).toEqual({
    status: "queued",
    channels: {
      post: {
        at: lunch,
        outcome: { status: "submitted", id: null },
        held: null,
      },
    },
  });
  expect(print).not.toHaveBeenCalled();
});

test("one that waits already, and would be moved, was held by nobody", async () => {
  const { notify } = createGuestbook();

  await notify.a.lunch(greet("Soup"), none);

  expect(
    await notify.a.lunch.plan(greet("Bread"), {
      at: new Date("2026-12-23T15:00:00Z"),
    }),
  ).toMatchObject({
    channels: { post: { at: new Date("2026-12-23T15:00:00Z"), held: null } },
  });
});

test("your plugins that listen never hear of a plan, and no provider does", async () => {
  const { notify, heard, provider } = createGuestbook();

  await notify.a.hello.plan(greet("Hi"));

  expect(heard).toEqual([]);
  expect(provider).not.toHaveBeenCalled();
});

test("a channel that was left out is null", async () => {
  const { notify } = startWorld(noon);

  expect(
    await notify.chat.newMessage.plan(message, { only: ["push"] }),
  ).toMatchObject({
    channels: { push: { at: noon }, email: null, inbox: null },
  });
});
