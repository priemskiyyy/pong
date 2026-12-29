import type { Clock } from "@priemskiyyy/noon";
import { channel, link, memory, plugin, Pong, quietHours } from "src/index";
import { hello } from "src/laws/hello.fixture";
import {
  ann,
  bob,
  chair,
  design,
  none,
  noon,
  ops,
  toMessage,
  toUser,
} from "src/laws/people.fixture";
import { pretend } from "src/laws/pretend.fixture";
import { createPost, postPeople, toPostUser } from "src/laws/small.fixture";
import { start } from "src/laws/start.fixture";
import { channels } from "src/sample/channels";
import { TeamId } from "src/sample/ids/TeamId";
import { people } from "src/sample/people";
import { createTestPong } from "src/testing/createTestPong";
import type { Plugin } from "src/types/Plugin";
import { expect, test, vi } from "vitest";
import { z } from "zod";

test("at night the push waits, the inbox and the code do not", async () => {
  // 23:30 in Berlin
  const { notify, advance, outbox } = start({
    now: new Date("2026-12-23T22:30:00Z"),
    users: [toUser("bob", { zone: "Europe/Berlin" })],
  });

  await notify.chat.newMessage(
    { to: bob, message: toMessage("m1"), room: design },
    none,
  );
  await notify.account.signInCode(
    { to: bob, attempt: { id: "a" }, code: "123456" },
    none,
  );
  await advance("1m");

  expect(outbox.push).toEqual([]);
  expect(outbox.inbox).toHaveLength(1);
  expect(outbox.email).toHaveLength(1);

  await advance("9h");

  // 08:00 in Berlin
  expect(outbox.push.map(({ at }) => at)).toEqual([
    new Date("2026-12-24T07:00:00Z"),
  ]);
});

test("everybody has quiet hours of their own", async () => {
  const mine = quietHours(async ({ id }) => {
    if (id === "bob") {
      return { from: "11:00", until: "13:30" };
    }

    return "never";
  });

  const own = new Pong({
    store: memory(),
    channels,
    people,
    plugins: [mine],
    mode: "live",
  });

  const pushed = own.notification({ ...hello, channels: { push: "now" } });

  const { notify, advance, outbox } = createTestPong(
    own.serve({ a: { pushed } }),
    { now: noon, people: { user: [bob, ann] } },
  );

  await notify.a.pushed({ to: [bob, ann], n: 1 }, none);
  await advance("1m");

  expect(outbox.push.map(({ address }) => address)).toEqual(ann.addresses.push);

  await advance("2h");

  expect(outbox.push.at(-1)).toMatchObject({
    address: bob.addresses.push[0],
    at: new Date("2026-12-23T13:30:00Z"),
  });
});

test("hours that 0.1.0 let people save, with one digit: they are read as with a zero before it", async () => {
  const own = new Pong({
    store: memory(),
    channels,
    people,
    plugins: [
      quietHours(() => ({ from: "22:00", until: pretend<Clock>("8:00") })),
    ],
    mode: "live",
  });

  const pushed = own.notification({ ...hello, channels: { push: "now" } });

  const { notify, advance, outbox } = createTestPong(
    own.serve({ a: { pushed } }),
    { now: noon, people: { user: [bob] } },
  );

  await notify.a.pushed({ to: bob, n: 1 }, none);
  await advance("11h");
  await notify.a.pushed({ to: bob, n: 2 }, none);
  await advance("10h");

  // The first one at once, and the one of 23:00 in the morning.
  expect(outbox.push.map(({ at }) => at)).toEqual([
    noon,
    new Date("2026-12-24T08:00:00Z"),
  ]);
});

test.each(["25:00", "24:00", "7:5", ":30", "abc"])(
  "hours from a database that are no time of the day, %s: nothing goes out before it expires, and you hear about it",
  async (until) => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    const own = new Pong({
      store: memory(),
      channels,
      people,
      plugins: [
        quietHours(() => ({ from: "22:00", until: pretend<Clock>(until) })),
      ],
      mode: "live",
    });

    // It is asked again every minute, so an hour is enough here: a day of that takes a minute on a database.
    const pushed = own.notification({
      ...hello,
      channels: { push: "now" },
      expires: "1h",
    });

    const { notify, advance, outbox } = createTestPong(
      own.serve({ a: { pushed } }),
      { now: noon, people: { user: [bob] } },
    );

    await notify.a.pushed({ to: bob, n: 1 }, none);
    await advance("1h");

    const [explained] = await notify.a.pushed.explain({ to: bob, n: 1 });

    expect(outbox.push).toEqual([]);
    expect(explained?.channels.push.at(-1)?.outcome).toEqual({
      status: "dropped",
      by: "expired",
    });
    expect(error.mock.calls.flat().join(" ")).toContain(
      `"${until}" is not a time of the day`,
    );

    error.mockRestore();
  },
);

test("a team with the id of a person is somebody else for a plugin, and for whoever watches", async () => {
  const asked: { who: string; id: unknown }[] = [];
  const heard: string[] = [];

  const own = new Pong({
    store: memory(),
    channels,
    people,
    plugins: [
      quietHours(({ who, id }) => {
        asked.push({ who, id });

        return "never";
      }),
      plugin({
        name: "ear",
        before: ({ to }) => {
          asked.push({ who: to.who, id: to.id });

          return { status: "go" };
        },
        after: ({ type, to }) => heard.push(`${type}: ${to.who} ${to.id}`),
      }),
    ],
    mode: "live",
  });

  const pushed = own.notification({ ...hello, channels: { push: "now" } });

  const alert = own.notification({
    ...hello,
    to: "team",
    channels: { slack: "now" },
    content: () => ({
      title: "",
      text: "",
      opens: link("https://acme.example"),
    }),
  });

  const { notify, advance } = createTestPong(
    own.serve({ a: { pushed, alert } }),
    {
      now: noon,
      people: { user: [bob], team: [{ ...ops, id: TeamId.parse(bob.id) }] },
    },
  );

  await notify.a.pushed({ to: bob, n: 1 }, none);
  await advance("0m");
  await notify.a.alert({ to: { id: TeamId.parse(bob.id) }, n: 1 }, none);
  await advance("0m");

  expect(asked).toEqual([
    { who: "user", id: "bob" },
    { who: "user", id: "bob" },
    { who: "team", id: "bob" },
    { who: "team", id: "bob" },
  ]);
  expect(heard).toEqual([
    "queued: user bob",
    "outcome: user bob",
    "queued: team bob",
    "outcome: team bob",
  ]);
});

test("no more than 30 an hour", async () => {
  const { notify, advance, outbox } = start();

  for (let amount = 0; amount < 40; amount += 1) {
    await notify.orders.changed(
      { to: bob, order: chair, change: { type: "refunded", amount } },
      none,
    );
  }

  await advance("1m");

  expect(outbox.push).toHaveLength(30);
  expect(outbox.inbox).toHaveLength(40);
});

test("a plugin of your own can do what limits() does", async () => {
  const { post } = createPost();

  const two = plugin({
    name: "two",
    before: async ({ sent, notification }) => {
      if (notification.kind === "urgent" || (await sent.count("1d")) < 2) {
        return { status: "go" };
      }

      return { status: "drop" };
    },
  });

  const own = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [two],
    mode: "live",
  });

  const posted = own.notification({ ...hello, channels: { post: "now" } });

  const { notify, advance, outbox } = createTestPong(
    own.serve({ a: { posted } }),
    { now: noon, people: { user: [toPostUser(bob.id)] } },
  );

  for (const n of [0, 1, 2, 3, 4]) {
    await notify.a.posted({ to: bob, n }, none);
    await advance("1m");
  }

  expect(outbox.post).toHaveLength(2);

  const [found] = await notify.a.posted.explain({ to: bob, n: 4 });

  expect(found?.channels.post.at(-1)?.outcome).toEqual({
    status: "dropped",
    by: "two",
  });
});

/** The same message with these plugins: when it left, and what became of it. */
const sendWith = async (plugins: Plugin[]) => {
  const { post } = createPost();

  const own = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins,
    mode: "live",
  });

  const posted = own.notification({ ...hello, channels: { post: "now" } });

  const { notify, advance, outbox } = createTestPong(
    own.serve({ a: { posted } }),
    { now: noon, people: { user: [toPostUser(bob.id)] } },
  );

  await notify.a.posted({ to: bob, n: 1 }, none);
  await advance("1m");

  const [early] = await notify.a.posted.explain({ to: bob, n: 1 });

  await advance("1d");

  const [found] = await notify.a.posted.explain({ to: bob, n: 1 });

  return {
    first: early?.channels.post.at(-1)?.outcome,
    sent: outbox.post.map(({ at }) => at),
    outcomes: found?.channels.post.map(({ outcome }) => outcome),
  };
};

test("several plugins want to wait: the latest one decides, wherever it stands", async () => {
  const one = new Date("2026-12-23T13:00:00Z");
  const two = new Date("2026-12-23T14:00:00Z");

  const waitUntil = (name: string, until: Date) =>
    plugin({
      name,
      before: ({ now }) => {
        if (now < until) {
          return { status: "wait", until };
        }

        return { status: "go" };
      },
    });

  const early = waitUntil("early", one);
  const late = waitUntil("late", two);
  const plain = await sendWith([early, late]);
  const reversed = await sendWith([late, early]);

  // Not until one first, and then until two: whoever asks why it waits hears the truth at once.
  expect(plain.first).toEqual({ status: "pending", until: two });
  expect(reversed.first).toEqual(plain.first);
  expect(plain.sent).toEqual([two]);
  expect(reversed.sent).toEqual([two]);
  expect(reversed.outcomes?.map(({ status }) => status)).toEqual(
    plain.outcomes?.map(({ status }) => status),
  );
});

test("several plugins drop it: the same one is named, wherever it stands", async () => {
  const drop = (name: string) =>
    plugin({ name, before: () => ({ status: "drop" }) });

  const plain = await sendWith([drop("a"), drop("b")]);

  expect(plain.outcomes?.at(-1)).toEqual({ status: "dropped", by: "a" });
  expect(await sendWith([drop("b"), drop("a")])).toEqual(plain);
});

test("a server that stops as soon as a webhook has its answer: every plugin heard of it before", async () => {
  const heard: string[] = [];

  const own = new Pong({
    store: memory(),
    channels: {
      post: channel({
        address: z.string(),
        content: ({ title }) => ({ title }),
        send: async () => ({ status: "submitted", id: "p1" }),
        confirms: "webhook",
      }),
    },
    people: postPeople,
    plugins: [
      plugin({
        name: "slow",
        after: async (event) => {
          await new Promise((resolve) => {
            setTimeout(resolve, 5);
          });

          if (event.type === "outcome") {
            heard.push(event.outcome.status);
          }
        },
      }),
    ],
    mode: "live",
  });

  const posted = own.notification({ ...hello, channels: { post: "now" } });
  const { notify, worker } = own.serve({ a: { posted } });

  await notify.a.posted({ to: bob, n: 1 }, none);
  await worker.run();
  await own.confirm.post({ id: "p1" }, { status: "delivered" });

  expect(heard).toEqual(["submitted", "delivered"]);
});
