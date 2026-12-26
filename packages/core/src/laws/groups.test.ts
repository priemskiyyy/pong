import { HeldClock } from "src/engine/time/HeldClock";
import { channel, entity, memory, plugin, Pong } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { bob, design, none, noon, toMessage } from "src/laws/people.fixture";
import { postPeople, toPostUser } from "src/laws/small.fixture";
import { start } from "src/laws/start.fixture";
import { app, pong } from "src/sample/pong";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import { createTestPong } from "src/testing/createTestPong";
import { startWorld } from "src/testing/startWorld";
import { expect, test, vi } from "vitest";
import { z } from "zod";

test("three messages: the first at once, the other two as one", async () => {
  const { notify, advance, outbox } = start();

  for (const id of ["m1", "m2", "m3"]) {
    await notify.chat.newMessage(
      { to: bob, message: toMessage(id), room: design },
      none,
    );
    await advance("5s");
  }

  await advance("5m");

  expect(outbox.push.map(({ content }) => content.body)).toEqual([
    "See you at five?",
    "2 new messages",
  ]);

  await advance("2h");

  expect(outbox.email).toHaveLength(1);
});

test("a hidden or deleted message in a group does not take the others with it, and is not counted", async () => {
  const { notify, advance, outbox } = start();

  for (const id of ["m1", "deleted", "m2", "hidden"]) {
    await notify.chat.newMessage(
      { to: bob, message: toMessage(id), room: design },
      none,
    );
  }

  await advance("1m");

  expect(outbox.push.map(({ content }) => content.body)).toEqual([
    "2 new messages",
  ]);

  const explainPush = async (id: string) => {
    const [found] = await notify.chat.newMessage.explain({
      to: bob,
      message: toMessage(id),
    });

    return found?.channels.push.at(-1)?.outcome;
  };

  expect(await explainPush("m1")).toMatchObject({ status: "submitted" });
  expect(await explainPush("m2")).toMatchObject({ status: "submitted" });
  expect(await explainPush("hidden")).toEqual({
    status: "dropped",
    by: "access",
  });
  expect(await explainPush("deleted")).toEqual({
    status: "dropped",
    by: "gone",
  });
});

test("social: Ann, Eve and 1 more liked your photo", async () => {
  const user = entity({
    id: z.string(),
    load: async (ids) => ids.map((id) => ({ id, name: id })),
  });

  const liked = pong.notification({
    ...hello,
    data: { photo: z.string(), by: user },
    channels: { push: "now" },
    group: { by: ({ photo }) => photo, within: "10m" },
    content: ({ all }) => {
      const [first, second, ...others] = all.map(({ by }) => by.name);

      return {
        title: "Your photo",
        text: `${first}, ${second} and ${others.length} more liked it`,
        opens: app.signIn({}),
      };
    },
  });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ social: { liked } }),
    { now: noon, people: { user: [bob] } },
  );

  for (const id of ["Ann", "Eve", "Tom"]) {
    await notify.social.liked({ to: bob, photo: "p", by: { id } }, none);
  }

  await advance("1h");

  expect(outbox.push.map(({ content }) => content.body)).toEqual([
    "Ann, Eve and 1 more liked it",
  ]);
});

test("shop at night: shipped and delivered by the morning is one message, the last one", async () => {
  const moved = pong.notification({
    ...hello,
    data: { order: z.string(), state: z.string() },
    channels: { push: "now" },
    group: { by: ({ order }) => order, within: "1m" },
    content: ({ state }) => ({
      title: "Order",
      text: state,
      opens: app.signIn({}),
    }),
  });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ shop: { moved } }),
    { now: new Date("2026-12-23T23:00:00Z"), people: { user: [bob] } },
  );

  await notify.shop.moved({ to: bob, order: "1", state: "shipped" }, none);
  await advance("5h");
  await notify.shop.moved({ to: bob, order: "1", state: "delivered" }, none);
  await advance("6h");

  expect(outbox.push.map(({ content }) => content.body)).toEqual(["delivered"]);
});

const joined = {
  ...hello,
  channels: { push: "now" } satisfies { push: "now" },
};

const inOne = { by: () => "all", within: "5m" } satisfies {
  by: () => string;
  within: "5m";
};

test("one message of a group is asked about forever: the others go, and that one is given up", async () => {
  const chat = pong.notification({
    ...joined,
    group: inOne,
    access: async ({ n }) => {
      if (n === 2) {
        await new Promise(() => {});
      }

      return true;
    },
    content: ({ all }) => ({
      ...hello.content(),
      title: all.map(({ n }) => n).join("+"),
    }),
  });

  const { notify, advance, outbox } = startWorld(pong.serve({ a: { chat } }), {
    clock: new HeldClock(noon),
    people: { user: [bob] },
    patience: 20,
  });

  for (const n of [1, 2, 3]) {
    await notify.a.chat({ to: bob, n }, none);
  }

  await advance("1h");

  const [found] = await notify.a.chat.explain({ to: bob, n: 2 });

  expect(outbox.push.map(({ content }) => content.title)).toEqual(["1+3"]);
  expect(found?.channels.push.at(-1)?.outcome).toEqual({
    status: "failed",
    reason: "threw",
  });
});

test.each([
  { name: "throws", fail: () => Promise.reject(new Error("Not readable")) },
  { name: "hangs", fail: () => new Promise<never>(() => {}) },
])(
  "loading a whole group $name because of one of them: each is loaded alone",
  async ({ fail }) => {
    const loads: string[] = [];

    const photo = entity({
      id: z.string(),
      load: async (ids) => {
        loads.push(ids.join("+"));

        if (ids.includes("broken")) {
          await fail();
        }

        return ids.map((id) => ({ id }));
      },
    });

    const liked = pong.notification({
      ...joined,
      group: inOne,
      data: { photo },
      content: ({ all }) => ({
        ...hello.content(),
        title: all.map(({ photo: { id } }) => id).join("+"),
      }),
    });

    const { notify, advance, outbox } = startWorld(
      pong.serve({ a: { liked } }),
      { clock: new HeldClock(noon), people: { user: [bob] }, patience: 20 },
    );

    for (const id of ["one", "broken", "two"]) {
      await notify.a.liked({ to: bob, photo: { id } }, none);
    }

    await advance("30s");

    expect(outbox.push.map(({ content }) => content.title)).toEqual([
      "one+two",
    ]);
    expect(loads.slice(0, 4)).toEqual([
      "one+broken+two",
      "one",
      "broken",
      "two",
    ]);

    await advance("1h");

    const [found] = await notify.a.liked.explain({
      to: bob,
      photo: { id: "broken" },
    });

    expect(outbox.push).toHaveLength(1);
    expect(found?.channels.push.at(-1)?.outcome).toEqual({
      status: "failed",
      reason: "threw",
    });
    // Once with the others, and then four times alone: there is nobody left to load it with.
    expect(loads).toHaveLength(7);
  },
);

test("an app that needs nearly all of its time for every answer: no other worker takes over in between", async () => {
  const clock = new HeldClock(noon);
  const steps = new Set<string>();
  const written: string[] = [];

  /** What happens at the same time takes the time only once. */
  const takeLong = (step: string) => {
    if (!steps.has(step)) {
      steps.add(step);
      clock.moveTo(clock.now() + 29_000);
    }
  };

  const photo = entity({
    id: z.string(),
    load: async (ids) => {
      takeLong(ids.length > 1 ? "load together" : "load alone");

      if (ids.length > 1) {
        throw new Error("Too many at once");
      }

      return ids.map((id) => ({ id }));
    },
  });

  const slow = plugin({
    name: "slow",
    before: () => {
      takeLong("the person");

      return { status: "go" };
    },
    after: () => {},
  });

  const post = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    render: async ({ title }) => {
      written.push(title);
      takeLong(`words for ${title.length} messages`);
      await other.advance("0m");

      if (title.includes("3")) {
        throw new Error("There are no words for this one");
      }

      return { title };
    },
    send: async () => ({ status: "submitted" }),
  });

  const small = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [slow],
    mode: "live",
  });

  const liked = small.notification({
    ...hello,
    group: { by: () => "all", within: "5m" },
    channels: { post: "now" },
    data: { photo },
    content: ({ all }) => ({
      ...hello.content(),
      title: all.map((one) => one.photo.id).join(""),
    }),
  });

  const options = {
    clock,
    database: new MemoryDatabase(),
    people: { user: [toPostUser(bob.id)] },
  };

  const served = small.serve({ a: { liked } });
  const one = startWorld(served, options);
  const other = startWorld(served, options);

  for (const id of ["1", "2", "3"]) {
    await one.notify.a.liked({ to: bob, photo: { id } }, none);
  }

  await one.advance("0m");

  expect(steps.size).toBe(6);
  // The last one is the retry of the message without words. It is time for that by now.
  expect(written).toEqual(["123", "1", "2", "3", "12", "3"]);
  expect(one.outbox.post.map(({ content }) => content.title)).toEqual(["12"]);
});

test("one message of a group has nobody who wrote it, so there are no words for it: the others go without it", async () => {
  const chat = pong.notification({
    ...hello,
    data: { n: z.number(), from: z.object({ name: z.string() }).nullable() },
    channels: { push: "now" },
    group: { by: () => "all", within: "5m" },
    // The newest one speaks for all of them.
    content: ({ from, count }) => {
      if (from === null) {
        throw new TypeError("Cannot read properties of null (reading 'name')");
      }

      return {
        title: from.name,
        text: `${count} new messages`,
        opens: app.signIn({}),
      };
    },
  });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { chat } }),
    { now: noon, people: { user: [bob] } },
  );

  vi.spyOn(console, "error").mockImplementation(() => {});

  const from = { name: "Ann" };

  await notify.a.chat({ to: bob, n: 1, from }, none);
  await advance("1m");
  await notify.a.chat({ to: bob, n: 2, from }, none);
  await notify.a.chat({ to: bob, n: 3, from }, none);
  await notify.a.chat({ to: bob, n: 4, from: null }, none);
  await advance("1d");

  const [last] = await notify.a.chat.explain({ to: bob, n: 4, from: null });

  expect(outbox.push.map(({ content }) => content.body)).toEqual([
    "1 new messages",
    "2 new messages",
  ]);
  expect(last?.channels.push.at(-1)?.outcome).toEqual({
    status: "failed",
    reason: "threw",
  });
});
