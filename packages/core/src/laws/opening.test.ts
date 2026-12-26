import { type } from "arktype";
import { HeldClock } from "src/engine/time/HeldClock";
import { channel, memory, pages, plugin, Pong } from "src/index";
import { bob, noon } from "src/laws/people.fixture";
import { pretend } from "src/laws/pretend.fixture";
import { startWorld } from "src/testing/startWorld";
import type { Answer } from "src/types/Answer";
import type { Outgoing } from "src/types/Outgoing";
import type { Page } from "src/types/Page";
import type { StandardSchema } from "src/types/StandardSchema";
import { link } from "src/utils/link";
import * as v from "valibot";
import { expect, test } from "vitest";
import { z } from "zod";

const none: { tx: "none" } = { tx: "none" };
const now = "now";

/** The row of a library that hands over objects of its own. It has an id, and more than that. */
class Row {
  id = "r1";
  name = "Secret plans";
  members = [{ id: "ann", email: "ann@acme.example" }];
  toJSON = () => ({ id: this.id, name: this.name, members: this.members });
}

/** A whole room, as the app has it. The page of the app needs only its id. */
const room = {
  id: "r1",
  name: "Secret plans",
  members: [
    { id: "ann", email: "ann@acme.example" },
    { id: "cat", email: "cat@acme.example" },
  ],
};

const app = pages(
  {
    room: { schema: z.object({ id: z.string() }) },
    guests: {
      schema: z.object({
        id: z.string(),
        members: z.array(z.object({ id: z.string() })),
      }),
    },
    day: { schema: z.object({ on: z.coerce.date() }) },
    short: { schema: z.object({ id: z.string().max(3) }) },
    renamed: {
      schema: z
        .object({ id: z.string(), note: z.string().optional() })
        .transform(({ id, note }) => ({ id, hint: note })),
    },
    count: { schema: z.object({ n: z.string().transform(Number) }) },
    whole: {
      schema: z.object({ id: z.string() }).transform(({ id }) => id),
    },
    part: {
      schema: z.object({
        room: z.object({ id: z.string() }).transform(({ id }) => id),
      }),
    },
    first: {
      schema: z.object({
        ids: z.array(z.string()).transform((ids) => ids.slice(0, 1)),
      }),
    },
    named: {
      schema: z.object({
        rooms: z.record(z.string(), z.object({ id: z.string() })),
      }),
    },
    strict: { schema: z.strictObject({ id: z.string() }) },
    loose: { schema: z.looseObject({ id: z.string() }) },
    valibot: { schema: v.object({ id: v.string() }) },
    arkOpen: { schema: type({ id: "string" }) },
    arkInside: {
      schema: type({ "+": "delete", rooms: type({ id: "string" }).array() }),
    },
    arkClosed: { schema: type({ "+": "delete", id: "string" }) },
    signIn: { schema: z.object({}) },
  },
  {
    room: ({ id }) => `/rooms/${id}`,
    guests: ({ id }) => `/rooms/${id}/guests`,
    day: ({ on }) => `/days/${on}`,
    short: ({ id }) => `/short/${id}`,
    renamed: ({ id }) => `/renamed/${id}`,
    count: ({ n }) => `/count/${n}`,
    whole: ({ id }) => `/whole/${id}`,
    part: ({ room }) => `/part/${room.id}`,
    first: () => "/first",
    named: () => "/named",
    strict: ({ id }) => `/strict/${id}`,
    loose: ({ id }) => `/loose/${id}`,
    arkOpen: ({ id }) => `/ark/${id}`,
    arkInside: () => "/ark",
    arkClosed: ({ id }) => `/ark/${id}`,
    valibot: ({ id }) => `/valibot/${id}`,
    signIn: () => "/sign-in",
  },
);

const Slow: StandardSchema<{ id: string }> = {
  "~standard": {
    version: 1,
    vendor: "nobody",
    validate: async (value) =>
      z.object({ id: z.string() })["~standard"].validate(value),
  },
};

const slow = pages({ slow: { schema: Slow } }, { slow: () => "/slow" });

type Push = Outgoing<string, { title: string }, "page">;

const start = ({
  opens,
  title = null,
  answers = [],
}: {
  opens: () => Page;
  /** The words of the push itself. */
  title?: string | null;
  answers?: (Answer | Error)[];
}) => {
  const pushes: Push[] = [];

  const emails: Outgoing<string, { title: string; link: string }, "link">[] =
    [];

  const thrown: string[] = [];

  const push = channel({
    address: z.string(),
    opens: "page",
    idempotent: "1d",
    content: ({ title }) => ({ title }),
    send: async (message) => {
      const answer = answers[pushes.length];

      pushes.push(message);

      if (answer instanceof Error) {
        throw answer;
      }

      return answer ?? { status: "submitted" };
    },
  });

  const email = channel({
    address: z.string(),
    content: ({ title, link }) => ({ title, link }),
    send: async (message) => {
      emails.push(message);

      return { status: "submitted" };
    },
  });

  const pong = new Pong({
    store: memory(),
    channels: { push, email },
    people: { user: async () => [person] },
    plugins: [
      plugin({
        name: "listening",
        after: (event) => {
          if (event.type === "threw") {
            thrown.push(`${event.error}`);
          }
        },
      }),
    ],
    mode: "live",
  });

  const hello = pong.notification({
    kind: "activity",
    to: "user",
    access: "everyone",
    data: {},
    channels: {
      push: title === null ? now : { content: () => ({ title }) },
      email: now,
    },
    content: () => ({ title: "Hello", text: "", opens: opens() }),
  });

  const world = startWorld(pong.serve({ a: { hello } }), {
    clock: new HeldClock(new Date(noon)),
    people: { user: [person] },
    isLive: true,
  });

  return {
    pushes,
    emails,
    thrown,
    say: async () => {
      await world.notify.a.hello({ to: person }, none);
      await world.advance("0m");
    },
    advance: world.advance,
  };
};

const person = {
  id: bob.id,
  locale: "en",
  zone: "UTC",
  addresses: { push: "token", email: "bob@acme.example" },
};

test.each<{ what: string; opens: () => Page; page: object }>([
  {
    what: "only the id",
    opens: () => app.room(room),
    page: { type: "room", data: { id: "r1" } },
  },
  {
    what: "in a list as well",
    opens: () => app.guests(room),
    page: {
      type: "guests",
      data: { id: "r1", members: [{ id: "ann" }, { id: "cat" }] },
    },
  },
  {
    what: "a schema of another library",
    opens: () => app.valibot(room),
    page: { type: "valibot", data: { id: "r1" } },
  },
  {
    what: "ArkType, which was told to drop the rest",
    opens: () => app.arkClosed(room),
    page: { type: "arkClosed", data: { id: "r1" } },
  },
  {
    what: "a row of a library",
    opens: () => app.room(new Row()),
    page: { type: "room", data: { id: "r1" } },
  },
  {
    what: "rows with names of their own",
    opens: () => app.named({ rooms: { one: new Row(), two: room } }),
    page: {
      type: "named",
      data: { rooms: { one: { id: "r1" }, two: { id: "r1" } } },
    },
  },
  {
    what: "a schema that takes nothing else",
    opens: () => app.strict({ id: "r1" }),
    page: { type: "strict", data: { id: "r1" } },
  },
  {
    what: "nothing at all",
    opens: () => app.signIn(pretend(room)),
    page: { type: "signIn", data: {} },
  },
  {
    what: "what went into the schema, and not what came out of it",
    opens: () => app.count({ n: "42" }),
    page: { type: "count", data: { n: "42" } },
  },
  {
    what: "a time as the phone reads it",
    opens: () => app.day({ on: new Date("2026-12-24T00:00:00Z") }),
    page: { type: "day", data: { on: "2026-12-24T00:00:00.000Z" } },
  },
])(
  "a push opens a page of the app, and carries only what this page needs: $what",
  async ({ opens, page }) => {
    const { say, pushes, thrown } = start({ opens });

    await say();

    expect(thrown).toEqual([]);
    expect(pushes).toMatchObject([{ content: { title: "Hello" }, page }]);
    expect(JSON.stringify(pushes)).not.toContain("Secret plans");
    expect(JSON.stringify(pushes)).not.toContain("ann@acme.example");
  },
);

test("a push with words of its own opens the same page", async () => {
  const { say, pushes } = start({
    opens: () => app.room(room),
    title: "In its own words",
  });

  await say();

  expect(pushes).toMatchObject([
    {
      content: { title: "In its own words" },
      page: { type: "room", data: { id: "r1" } },
    },
  ]);
});

test("a channel for links gets the link, and no page", async () => {
  const { say, emails } = start({ opens: () => app.room(room) });

  await say();

  expect(emails).toMatchObject([
    { content: { link: "/rooms/r1" }, page: null },
  ]);
});

test("a push that comes again opens what it opened the first time", async () => {
  let id = "r1";

  const { say, pushes, advance } = start({
    opens: () => app.room({ id }),
    answers: [new Error("The connection broke")],
  });

  await say();
  id = "r2";
  await advance("1h");

  expect(pushes).toHaveLength(2);
  expect(pushes[1]?.key).toBe(pushes[0]?.key);
  expect(pushes.map(({ page }) => page.data)).toEqual([
    { id: "r1" },
    { id: "r1" },
  ]);
});

test.each<{ what: string; opens: () => Page; says: RegExp }>([
  {
    what: "what the page does not take",
    opens: () => app.short({ id: "too long" }),
    says: /page "short" does not take what a\.hello gives it/,
  },
  {
    what: "fields with other names",
    opens: () => app.renamed({ id: "r1", note: "psst" }),
    says: /page "renamed".*gives its fields other names/,
  },
  {
    what: "something that is only a text afterwards",
    opens: () => app.whole(room),
    says: /page "whole" would not open/,
  },
  {
    what: "a part that is only a text afterwards",
    opens: () => app.part({ room }),
    says: /page "part" would not open/,
  },
  {
    what: "a row that is only a text afterwards",
    opens: () => app.part({ room: new Row() }),
    says: /page "part" would not open/,
  },
  {
    what: "a list of which it takes the first",
    opens: () => app.first({ ids: ["mine", "ann@acme.example"] }),
    says: /page "first" would not open/,
  },
  {
    what: "a schema that hands on what it does not know",
    opens: () => app.arkOpen(room),
    says: /page "arkOpen" hands on fields that it does not know.*"\+": "delete"/,
  },
  {
    what: "the same, and this time there is nothing else in it",
    opens: () => app.arkOpen({ id: "r1" }),
    says: /page "arkOpen" hands on/,
  },
  {
    what: "a part of a schema that hands on what it does not know",
    opens: () => app.arkInside({ rooms: [{ id: "r0" }, room] }),
    says: /page "arkInside" hands on/,
  },
  {
    what: "a schema that takes everything, and says so",
    opens: () => app.loose(room),
    says: /page "loose" hands on/,
  },
  {
    what: "a schema that takes its time",
    opens: () => slow.slow(room),
    says: /page "slow" takes its time.*at once/,
  },
  {
    what: "a link, from somebody whose types are wrong",
    opens: () => pretend(link("https://acme.example")),
    says: /can only open a page/,
  },
])(
  "a phone could not open it, so no push goes, and the app hears why: $what",
  async ({ opens, says }) => {
    const { say, pushes, emails, thrown, advance } = start({ opens });

    await say();
    await advance("1d");

    expect(JSON.stringify(pushes)).not.toContain("ann@acme.example");
    expect(pushes).toEqual([]);
    expect(thrown[0]).toMatch(says);
    // The email knows its link, and has nothing to do with it.
    expect(emails).toHaveLength(1);
  },
);
