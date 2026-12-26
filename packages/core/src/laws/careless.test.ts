import { HeldClock } from "src/engine/time/HeldClock";
import { channel, memory, plugin, Pong } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { ann, bob, noon, none, toUser } from "src/laws/people.fixture";
import { createPost, postPeople } from "src/laws/small.fixture";
import { pong } from "src/sample/pong";
import { createTestPong } from "src/testing/createTestPong";
import { startWorld } from "src/testing/startWorld";
import type { Duration } from "src/types/Duration";
import type { PongEvent } from "src/types/PongEvent";
import { expect, test } from "vitest";
import { z } from "zod";

const people = { user: [{ ...ann, addresses: { post: "ann" } }] };

test("a plugin that changes what it was given changes it for nobody else", async () => {
  const seen: object[] = [];

  const look = (name: string) =>
    plugin({
      name,
      before: ({ now, notification, channel, to, sent }) => {
        seen.push(
          structuredClone({ now, notification, channel, to }),
          Object.keys(sent),
        );
        now.setFullYear(2000);
        notification.kind = "urgent";
        channel.silent = true;
        to.zone = "Asia/Tokyo";
        sent.count = async () => 0;

        return { status: "go" };
      },
    });

  const { post } = createPost();

  const small = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [look("one"), look("two")],
    mode: "live",
  });

  const note = small.notification({ ...hello, channels: { post: "now" } });

  const { notify, advance, outbox } = createTestPong(
    small.serve({ a: { note } }),
    { now: noon, people },
  );

  await notify.a.note({ to: ann, n: 1 }, none);
  await advance("1m");

  expect(seen.slice(2)).toEqual(seen.slice(0, 2));
  expect(seen[0]).toEqual({
    now: noon,
    notification: { name: "a.note", kind: "activity" },
    channel: { name: "post", silent: false },
    to: { who: "user", id: ann.id, locale: ann.locale, zone: ann.zone },
  });
  expect(outbox.post).toHaveLength(1);
});

test("a plugin that changes an event changes it for nobody else", async () => {
  const heard: object[] = [];

  const listen = (name: string) =>
    plugin({
      name,
      after: (event) => {
        heard.push(structuredClone(event));
        event.to.who = "team";
        event.to.id = "somebody else";
        event.notification.kind = "news";

        if (event.type === "outcome") {
          event.channel = "sms";
          event.outcome = { status: "failed", reason: "refused" };
        }
      },
    });

  const { post } = createPost();

  const small = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [listen("one"), listen("two")],
    mode: "live",
  });

  const note = small.notification({ ...hello, channels: { post: "now" } });

  const { notify, advance } = createTestPong(small.serve({ a: { note } }), {
    now: noon,
    people,
  });

  await notify.a.note({ to: ann, n: 1 }, none);
  await advance("1m");

  const [queued, queuedAgain, ended, endedAgain] = heard;

  expect(heard).toHaveLength(4);
  expect(queuedAgain).toEqual(queued);
  expect(endedAgain).toEqual(ended);
  expect(ended).toMatchObject({
    to: { who: "user", id: ann.id },
    outcome: { status: "submitted" },
  });

  const [message] = await notify.a.note.explain({ to: ann, n: 1 });

  expect(message?.channels.post?.map(({ outcome }) => outcome.status)).toEqual([
    "pending",
    "submitted",
  ]);
});

test("a plugin hears the very error that was thrown, so it can ask for its class and its fields", async () => {
  class QuotaError extends Error {
    quota = 5;
  }

  const thrown = new QuotaError("too many");
  const heard: unknown[] = [];

  const { post } = createPost();

  const small = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [
      plugin({
        name: "tell",
        after: (event) => {
          if (event.type === "threw") {
            heard.push(event.error);
          }
        },
      }),
    ],
    mode: "live",
  });

  const note = small.notification({
    ...hello,
    channels: { post: "now" },
    content: () => {
      throw thrown;
    },
  });

  const { notify, advance } = createTestPong(small.serve({ a: { note } }), {
    now: noon,
    people,
  });

  await notify.a.note({ to: ann, n: 1 }, none);
  await advance("0m");

  expect(heard).toHaveLength(1);
  expect(heard[0]).toBe(thrown);
});

test.each([
  { name: "always returns the same page", readPage: () => [bob, ann] },
  {
    name: "goes round in circles",
    readPage: (page: number) => [[bob], [ann]][page % 2] ?? [],
  },
])(
  "an audience that $name ends with an error, and nobody gets anything",
  async ({ readPage }) => {
    const note = pong.notification({
      ...hello,
      kind: "news",
      channels: { inbox: "now" },
    });

    const { notify, advance, outbox } = createTestPong(
      pong.serve({ a: { note } }),
      { now: noon, people: { user: [bob, ann] } },
    );

    let pages = 0;

    await notify.a.note.prefer({ to: bob, channels: { inbox: true } });

    await expect(
      notify.a.note.broadcast(
        { n: 1 },
        {
          audience: async () => {
            pages += 1;

            if (pages > 100) {
              throw new Error("This would go on forever");
            }

            return readPage(pages);
          },
          max: 10,
        },
      ),
    ).rejects.toMatchObject({ code: "INVALID_CONFIGURATION" });
    await advance("1m");

    expect(outbox.inbox).toEqual([]);
  },
);

test("a broadcast for nine o'clock, and nobody knows the zone of the last one: nobody gets it, and not the first pages only", async () => {
  const note = pong.notification({
    ...hello,
    kind: "news",
    channels: { inbox: "now" },
  });

  const crowd = Array.from({ length: 600 }, (_, index) =>
    toUser(`u${index}`, { zone: index === 599 ? "Atlantis" : "UTC" }),
  );

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { note } }),
    { now: noon, people: { user: crowd } },
  );

  await expect(
    notify.a.note.broadcast(
      { n: 1 },
      {
        audience: async (after) => {
          if (after === null) {
            return crowd;
          }

          return [];
        },
        max: 1000,
        at: { next: "09:00" },
      },
    ),
  ).rejects.toMatchObject({ code: "INVALID_DATA" });

  await advance("2d");

  expect(outbox.inbox).toEqual([]);

  const found = await Promise.all(
    [0, 499].map(async (index) =>
      notify.a.note.explain({ to: crowd[index] ?? bob, n: 1 }),
    ),
  );

  expect(found).toEqual([[], []]);
});

test("people that take too long are asked again until it expires, and are no reason to give up", async () => {
  let isDown = true;
  const { post } = createPost();
  const events: PongEvent[] = [];

  const small = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [
      plugin({ name: "events", after: (event) => events.push(event) }),
      plugin({
        name: "slow",
        before: async () => {
          if (isDown) {
            await new Promise(() => {});
          }

          return { status: "go" };
        },
      }),
    ],
    mode: "live",
  });

  const note = small.notification({ ...hello, channels: { post: "now" } });

  const { notify, advance, outbox } = startWorld(small.serve({ a: { note } }), {
    clock: new HeldClock(noon),
    people,
    patience: 5,
  });

  await notify.a.note({ to: ann, n: 1 }, none);
  await advance("9m");

  // Once at the start, and then every minute.
  expect(events.filter(({ type }) => type === "threw").length).toBe(10);
  expect(events.filter(({ type }) => type === "outcome")).toEqual([]);

  isDown = false;
  await advance("2m");

  expect(outbox.post).toHaveLength(1);
});

test("a message that joins one in trouble gets all of its own tries", async () => {
  const titles: string[] = [];
  let isDown = true;

  const note = pong.notification({
    ...hello,
    access: () => {
      if (isDown) {
        throw new Error("The database is away");
      }

      return true;
    },
    group: { by: () => "all", within: "5m" },
    channels: { push: "now" },
    content: ({ all }) => {
      titles.push(all.map(({ n }) => n).join());

      return hello.content();
    },
  });

  const { notify, advance } = createTestPong(pong.serve({ a: { note } }), {
    now: noon,
    people: { user: [bob] },
  });

  await notify.a.note({ to: bob, n: 1 }, none);
  await advance("150s");
  // The first one was tried three times by now.
  await notify.a.note({ to: bob, n: 2 }, none);
  await advance("1m");
  isDown = false;
  await advance("10m");

  expect(titles).toEqual(["2"]);
});

const strange: { about: string; after: Duration }[] = [
  // What an adapter does with a header that is not there.
  { about: "that nobody can read", after: `${Number(undefined)}s` },
  { about: "that is longer than anybody lives", after: "99999999d" },
];

test.each(strange)(
  "busy with a time $about is still busy, and no doubt",
  async ({ after }) => {
    const answers: string[] = [];

    const post = channel({
      address: z.string(),
      content: ({ title }) => ({ title }),
      send: async () => {
        if (answers.length > 0) {
          answers.push("submitted");

          return { status: "submitted" };
        }

        answers.push("busy");

        return { status: "busy", after };
      },
    });

    const small = new Pong({
      store: memory(),
      channels: { post },
      people: postPeople,
      plugins: [plugin({ name: "quiet", after: () => {} })],
      mode: "live",
    });

    const note = small.notification({ ...hello, channels: { post: "now" } });

    const { notify, advance } = startWorld(small.serve({ a: { note } }), {
      clock: new HeldClock(noon),
      people,
      isLive: true,
    });

    await notify.a.note({ to: ann, n: 1 }, none);
    await advance("5m");

    expect(answers).toEqual(["busy", "submitted"]);
  },
);
