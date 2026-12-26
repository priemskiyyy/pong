import { HeldClock } from "src/engine/time/HeldClock";
import { channel, memory, plugin, Pong } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { bob, none, noon } from "src/laws/people.fixture";
import { postPeople, toPostUser } from "src/laws/small.fixture";
import { app as sample } from "src/sample/pong";
import { startWorld } from "src/testing/startWorld";
import type { Answer } from "src/types/Answer";
import { expect, test } from "vitest";
import { z } from "zod";

const TAKEN = { status: "submitted" } satisfies Answer;

const opens = sample.signIn({});

/** Letters that say what time it is, and a provider whose answers the test gives, one after the other. */
const start = ({
  answers = [],
  isInbox = false,
}: { answers?: (() => Answer)[]; isInbox?: boolean } = {}) => {
  const asked: { by: string; now: string }[] = [];
  const received: string[] = [];

  const note = (by: string, now: Date) => {
    asked.push({ by, now: now.toISOString().slice(11, 16) });
  };

  const createLetter = (inbox: boolean) =>
    channel({
      inbox,
      address: z.string(),
      content: ({ title }) => ({ title }),
      idempotent: "1d",
      send: async ({ content }) => {
        const answer = answers.shift();

        received.push(content.title);

        if (answer === undefined) {
          return TAKEN;
        }

        return answer();
      },
    });

  const pong = new Pong({
    store: memory(),
    channels: { post: createLetter(false), later: createLetter(isInbox) },
    people: {
      user: async (ids: (typeof bob.id)[]) => {
        const users = await postPeople.user(ids);

        return users.map((user) => ({
          ...user,
          addresses: { post: "bob", later: "bob" },
        }));
      },
    },
    // Somebody listens, so that what the provider throws is not printed.
    plugins: [plugin({ name: "listening", after: () => {} })],
    mode: "live",
  });

  const world = {
    clock: new HeldClock(noon),
    people: {
      user: [
        { ...toPostUser(bob.id), addresses: { post: "bob", later: "bob" } },
      ],
    },
    isLive: true,
  };

  return { pong, world, asked, received, note };
};

const readTime = (now: Date) => now.toISOString().slice(11, 16);

test("everybody who is asked gets the time of the clock, for each channel the one when it goes", async () => {
  const { pong, world, asked, note } = start();

  const letter = pong.notification({
    ...hello,
    channels: {
      post: "now",
      later: {
        when: { after: "2h", unless: "seen" },
        content: ({ now }) => {
          note("own words", now);

          return { title: "Later" };
        },
      },
    },
    access: ({ now }) => {
      note("access", now);

      return true;
    },
    relevant: ({ now }) => {
      note("relevant", now);

      return true;
    },
    content: ({ now }) => {
      note("words", now);

      return { title: "Now", text: "", opens };
    },
  });

  const { notify, advance } = startWorld(pong.serve({ a: { letter } }), world);

  await notify.a.letter({ to: bob, n: 1 }, none);
  await advance("3h");

  expect(asked).toEqual([
    { by: "access", now: "12:00" },
    { by: "relevant", now: "12:00" },
    { by: "words", now: "12:00" },
    { by: "access", now: "14:00" },
    { by: "relevant", now: "14:00" },
    { by: "own words", now: "14:00" },
  ]);
});

test("a reminder is of no use once it has begun, and a plan knows that, too", async () => {
  const { pong, world, received } = start();

  const reminder = pong.notification({
    ...hello,
    data: { starts: z.iso.datetime().transform((when) => new Date(when)) },
    channels: { post: "now", later: { after: "2h", unless: "seen" } },
    relevant: ({ starts, now }) => starts > now,
    content: ({ starts, now }) => ({
      title: `In ${(starts.getTime() - now.getTime()) / 60_000} minutes`,
      text: "",
      opens,
    }),
  });

  const { notify, advance } = startWorld(
    pong.serve({ a: { reminder } }),
    world,
  );

  const party = { to: bob, starts: "2026-12-23T13:00:00.000Z" };
  const planned = await notify.a.reminder.plan(party);

  expect(planned).toMatchObject({
    channels: {
      post: { outcome: { status: "submitted" } },
      later: { outcome: { status: "dropped", by: "relevant" } },
    },
  });

  await notify.a.reminder(party, none);
  await advance("1d");

  expect(received).toEqual(["In 60 minutes"]);
});

test("the provider was busy: the words are written again, with the time of then", async () => {
  const { pong, world, received } = start({
    answers: [() => ({ status: "busy", after: "30m" })],
  });

  const letter = pong.notification({
    ...hello,
    channels: { post: "now" },
    content: ({ now }) => ({ title: readTime(now), text: "", opens }),
  });

  const { notify, advance } = startWorld(pong.serve({ a: { letter } }), world);

  await notify.a.letter({ to: bob, n: 1 }, none);
  await advance("1h");

  expect(received).toEqual(["12:00", "12:30"]);
});

test("nobody knows whether it arrived: it comes again word for word, with the time of before", async () => {
  const { pong, world, received } = start({
    answers: [
      () => {
        throw new Error("The connection broke");
      },
    ],
  });

  const letter = pong.notification({
    ...hello,
    channels: { post: "now" },
    content: ({ now }) => ({ title: readTime(now), text: "", opens }),
  });

  const { notify, advance } = startWorld(pong.serve({ a: { letter } }), world);

  await notify.a.letter({ to: bob, n: 1 }, none);
  await advance("1h");

  expect(received).toEqual(["12:00", "12:00"]);
});

test("whoever turns back the time does so for nobody else", async () => {
  // An inbox whose own words have no text shows the common ones, so both are written.
  const { pong, world, asked, note } = start({ isInbox: true });

  const turnBack = (by: string, now: Date) => {
    note(by, now);
    now.setUTCHours(0, 0, 0, 0);
  };

  const letter = pong.notification({
    ...hello,
    channels: {
      post: "now",
      later: {
        content: ({ now }) => {
          turnBack("own words", now);

          return { title: "Later" };
        },
      },
    },
    group: { by: () => "all", within: "5m" },
    access: ({ now }) => {
      turnBack("access", now);

      return true;
    },
    relevant: ({ now }) => {
      turnBack("relevant", now);

      return true;
    },
    content: ({ now }) => {
      turnBack("words", now);

      return { title: "Now", text: "", opens };
    },
  });

  const { notify, advance } = startWorld(pong.serve({ a: { letter } }), world);

  await notify.a.letter({ to: bob, n: 1 }, none);
  await notify.a.letter({ to: bob, n: 2 }, none);
  await advance("0m");

  expect(new Set(asked.map(({ by }) => by))).toEqual(
    new Set(["access", "relevant", "own words", "words"]),
  );
  expect(new Set(asked.map(({ now }) => now))).toEqual(new Set(["12:00"]));
});
