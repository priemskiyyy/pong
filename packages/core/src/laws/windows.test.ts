import { HeldClock } from "src/engine/time/HeldClock";
import { hello } from "src/laws/hello.fixture";
import { bob, none, noon, planned } from "src/laws/people.fixture";
import { app, pong } from "src/sample/pong";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import { startWorld } from "src/testing/startWorld";
import { expect, test } from "vitest";

/** Everything goes to one group. The first one leaves at once, and the others five minutes after the last one that left. */
const start = (now = noon) => {
  const clock = new HeldClock(now);

  const chat = pong.notification({
    ...hello,
    channels: { push: "now" },
    group: { by: () => "all", within: "5m" },
    content: ({ all }) => ({
      title: all.map(({ n }) => n).join("+"),
      text: "",
      opens: app.signIn({}),
    }),
  });

  const { notify, advance, outbox } = startWorld(pong.serve({ a: { chat } }), {
    clock,
    people: { user: [bob] },
  });

  return {
    clock,
    advance,
    chat: notify.a.chat,
    list: () =>
      outbox.push.map(
        ({ content, at }) =>
          `${content.title} at ${at.toISOString().slice(11, 16)}`,
      ),
  };
};

test("planned for a time that is over: it joins the group that waits", async () => {
  const { chat, advance, list } = start();

  await chat({ to: bob, n: 1 }, none);
  await advance("1m");
  await chat({ to: bob, n: 2 }, none);
  await advance("1m");
  // An hour before a meeting that starts in half an hour.
  await chat({ to: bob, n: 3 }, planned("2026-12-23T11:30:00Z"));
  await advance("1d");

  expect(list()).toEqual(["1 at 12:00", "2+3 at 12:05"]);
});

test("one that is sent now joins the one that was moved into the same window", async () => {
  const { chat, advance, list } = start();

  await chat({ to: bob, n: 2 }, planned("2026-12-23T18:00:00Z"));
  await chat({ to: bob, n: 1 }, none);
  await advance("1m");
  await chat({ to: bob, n: 2 }, planned("2026-12-23T12:02:00Z"));
  await chat({ to: bob, n: 3 }, none);
  await advance("1d");

  expect(list()).toEqual(["1 at 12:00", "2+3 at 12:05"]);
});

test("planned for almost the same time: the first one, and then the others together", async () => {
  const { chat, advance, list } = start();

  await chat({ to: bob, n: 1 }, planned("2026-12-23T14:00:00Z"));
  await chat({ to: bob, n: 2 }, planned("2026-12-23T14:01:00Z"));
  await chat({ to: bob, n: 3 }, planned("2026-12-23T14:02:00Z"));
  await chat({ to: bob, n: 4 }, planned("2026-12-23T14:30:00Z"));
  await advance("1d");

  expect(list()).toEqual(["1 at 14:00", "2+3 at 14:05", "4 at 14:30"]);
});

test("the same, but the latest one is planned first: still two, and not three in two minutes", async () => {
  const { chat, advance, list } = start();

  await chat({ to: bob, n: 4 }, planned("2026-12-23T14:30:00Z"));
  await chat({ to: bob, n: 3 }, planned("2026-12-23T14:02:00Z"));
  await chat({ to: bob, n: 2 }, planned("2026-12-23T14:01:00Z"));
  await chat({ to: bob, n: 1 }, planned("2026-12-23T14:00:00Z"));
  await advance("1d");

  expect(list()).toEqual(["1 at 14:00", "3+2 at 14:05", "4 at 14:30"]);
});

test("one that is sent now does not wait for the one that is planned for the next minute: that one waits for the end of the window", async () => {
  const { chat, advance, list } = start();

  await chat({ to: bob, n: 1 }, planned("2026-12-23T12:01:00Z"));
  await chat({ to: bob, n: 3 }, planned("2026-12-23T12:06:00Z"));
  await chat({ to: bob, n: 2 }, none);

  await advance("1d");

  expect(list()).toEqual(["2 at 12:00", "1 at 12:05", "3 at 12:10"]);
});

test("what is planned for tomorrow holds back nothing today, and nothing takes it along", async () => {
  const { chat, advance, list } = start();

  await chat({ to: bob, n: 1 }, planned("2026-12-24T12:00:00Z"));
  await chat({ to: bob, n: 2 }, none);
  await advance("1m");
  await chat({ to: bob, n: 3 }, none);
  await chat({ to: bob, n: 4 }, planned("2026-12-23T12:20:00Z"));
  await advance("2d");

  expect(list()).toEqual([
    "2 at 12:00",
    "3 at 12:05",
    "4 at 12:20",
    "1 at 12:00",
  ]);
});

test("planned for a time that is over, at night: it joins the one that waits for the morning", async () => {
  const { chat, advance, list } = start(new Date("2026-12-23T23:00:00Z"));

  await chat({ to: bob, n: 1 }, none);
  await advance("1m");
  await chat({ to: bob, n: 2 }, planned("2026-12-23T22:00:00Z"));
  await advance("1d");

  expect(list()).toEqual(["1+2 at 08:00"]);
});

test("nobody worked for a while: what comes in joins what is long due", async () => {
  const { chat, clock, advance, list } = start();

  await chat({ to: bob, n: 1 }, none);
  await advance("1m");
  await chat({ to: bob, n: 2 }, none);
  clock.moveTo(noon.getTime() + 600_000);
  await chat({ to: bob, n: 3 }, none);
  await advance("1d");

  expect(list()).toEqual(["1 at 12:00", "2+3 at 12:10"]);
});

test("chosen by hand: it takes no notice of its own time, but the group still collects it", async () => {
  const { chat, advance, list } = start();

  await chat({ to: bob, n: 1 }, none);
  await advance("1m");
  await chat({ to: bob, n: 2 }, { ...none, only: ["push"] });
  await advance("1d");

  expect(list()).toEqual(["1 at 12:00", "2 at 12:05"]);
});

test("sent again as an sms, by hand: it goes, and does not join one that waits for its email to fail", async () => {
  const both = pong.notification({
    ...hello,
    channels: {
      email: "now",
      sms: {
        when: { unless: "email" },
        content: ({ all }) => ({ text: all.map(({ n }) => n).join("+") }),
      },
    },
    group: { by: () => "all", within: "5m" },
  });

  const { notify, advance, outbox } = startWorld(pong.serve({ a: { both } }), {
    clock: new HeldClock(noon),
    people: { user: [bob] },
  });

  await notify.a.both({ to: bob, n: 1 }, none);
  await advance("1m");
  // Its email leaves at the end of the window, and until then its sms waits.
  await notify.a.both({ to: bob, n: 2 }, none);
  await notify.a.both({ to: bob, n: 1 }, { ...none, only: ["sms"] });
  await advance("1d");

  expect(outbox.email).toHaveLength(2);
  expect(outbox.sms.map(({ content }) => content.text)).toEqual(["1"]);
});

test("a window gives more time only to those that it holds up", async () => {
  const chat = pong.notification({
    ...hello,
    // The app cannot look up message 3, so that one waits for the app and not for the window.
    relevant: ({ n }) => {
      if (n === 3) {
        throw new Error("The database is down");
      }

      return true;
    },
    channels: { push: "now" },
    group: { by: () => "all", within: "5m" },
  });

  const database = new MemoryDatabase();
  const clock = new HeldClock(noon);

  const { notify, advance } = startWorld(pong.serve({ a: { chat } }), {
    clock,
    database,
    people: { user: [bob] },
  });

  const listLives = () =>
    database.transaction(async ({ deliveries }) => {
      const found = await deliveries.withMessages(ids);

      return new Map(
        found.flatMap(({ messages }) =>
          messages.map(({ id, expires }) => [ids.indexOf(id) + 2, expires]),
        ),
      );
    });

  const ids: string[] = [];

  // Planned first, so nobody knows yet that another one leaves right before them.
  for (const n of [2, 3]) {
    const answer = await notify.a.chat(
      { to: bob, n },
      planned("2026-12-23T12:06:00Z"),
    );

    if (answer.status === "queued") {
      ids.push(answer.id);
    }
  }

  await notify.a.chat({ to: bob, n: 1 }, planned("2026-12-23T12:04:00Z"));

  const before = await listLives();

  await advance("6m");

  const after = await listLives();
  const gained = [2, 3].map((n) => (after.get(n) ?? 0) - (before.get(n) ?? 0));

  expect(gained).toEqual([180_000, 0]);
});
