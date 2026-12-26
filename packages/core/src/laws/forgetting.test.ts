import { HeldClock } from "src/engine/time/HeldClock";
import { hashText } from "src/engine/values/hashText";
import { toStableJson } from "src/engine/values/toStableJson";
import { channel, consent, memory, plugin, Pong } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { bob, none, noon } from "src/laws/people.fixture";
import { postPeople, toPostUser } from "src/laws/small.fixture";
import { standStill } from "src/laws/standStill.fixture";
import { Nap } from "src/races/app/Nap";
import { ServerDatabase } from "src/races/app/ServerDatabase";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import { startWorld } from "src/testing/startWorld";
import type { Answer } from "src/types/Answer";
import type { Confirmation } from "src/types/Confirmation";
import { expect, test } from "vitest";
import { z } from "zod";

/** A web server, and another one that can fall asleep before any of its statements. */
const start = (
  answer: Answer<"webhook"> = { status: "submitted", id: "r1" },
) => {
  const database = new MemoryDatabase();
  const nap = new Nap();

  const post = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    rate: { address: "100/s" },
    confirms: "webhook",
    send: async () => answer,
  });

  const app = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [
      consent({ url: "https://acme.com/leave" }),
      plugin({ name: "listening", after: () => {} }),
    ],
    mode: "live",
  });

  const letter = app.notification({
    ...hello,
    kind: "news",
    channels: { post: "now" },
  });

  const chat = app.notification({
    ...hello,
    channels: { post: "now" },
    group: { by: () => "all", within: "5m" },
    // One of them has to wait, so the worker parts the group.
    access: ({ n }) => {
      if (n === 2) {
        throw new Error("The database of the app is away");
      }

      return true;
    },
  });

  const served = app.serve({ a: { letter, chat } });

  const options = {
    clock: new HeldClock(noon),
    people: { user: [toPostUser(bob.id)] },
    isLive: true,
  };

  return {
    database,
    nap,
    web: startWorld(served, { ...options, database }),
    other: startWorld(served, {
      ...options,
      database: new ServerDatabase(database, nap.pass),
    }),
  };
};

const who = `user:"${bob.id}"`;
const { addresses } = toPostUser(bob.id);

/** Everything that the database knows about anybody. The token is a new one if there was none. */
const listKnown = (database: MemoryDatabase, sent: string[]) =>
  database.transaction(async (transaction) => {
    const line = `post ${await hashText(toStableJson([addresses.post]))}`;

    return {
      messages: await transaction.messages.find({
        names: null,
        person: null,
        data: {},
      }),
      deliveries: await transaction.deliveries.withMessages(sent),
      history: await transaction.history.read(sent),
      preferences: await transaction.preferences.read(who),
      token: await transaction.tokens.take({
        token: "new",
        person: who,
        name: "a.letter",
        channel: "post",
      }),
      pace: await transaction.pace.read(line),
    };
  });

const NOTHING = {
  messages: [],
  deliveries: [],
  history: [],
  preferences: [],
  token: "new",
  pace: { free: 0 },
};

test("somebody is forgotten while a worker is before any of its statements: nothing about them is left", async () => {
  let hasSlept = true;
  let statement = 0;

  while (hasSlept) {
    statement += 1;

    const { database, nap, web, other } = start();
    const { letter, chat } = web.notify.a;

    await letter.prefer({ to: bob, channels: { post: true } });

    const answers = [
      await letter({ to: bob, n: 1 }, none),
      await chat({ to: bob, n: 1 }, none),
      await chat({ to: bob, n: 2 }, none),
    ];

    const sent = answers.flatMap((answer) => {
      if (answer.status === "limited") {
        return [];
      }

      return [answer.id];
    });

    nap.plan(statement);

    const working = other.advance("1s");

    await standStill();
    hasSlept = nap.isAsleep;

    // Nobody disturbed the last round, so there is something of everything to forget.
    if (!hasSlept) {
      const known = await listKnown(database, sent);

      expect(known.messages).toHaveLength(3);
      expect(known.deliveries).toHaveLength(3);
      expect(known.history).not.toHaveLength(0);
      expect(known.preferences).toHaveLength(1);
      expect(known.token).not.toBe("new");
      expect(known.pace.free).toBeGreaterThan(0);
    }

    const forgetting = web.person({ user: bob }).forget();

    await standStill();
    nap.end();
    await Promise.all([working, forgetting]);

    expect(
      await listKnown(database, sent),
      `before statement ${statement}`,
    ).toEqual(NOTHING);
  }

  expect(statement).toBeGreaterThan(20);
}, 180_000);

test("somebody is forgotten while the provider says that they wanted no more of it: nothing about them is left", async () => {
  let hasSlept = true;
  let statement = 0;

  while (hasSlept) {
    statement += 1;

    const { database, nap, web, other } = start({
      status: "rejected",
      reason: "unwanted",
    });

    const answer = await web.notify.a.chat({ to: bob, n: 1 }, none);

    if (answer.status === "limited") {
      throw new Error("Nothing has a limit here");
    }

    nap.plan(statement);

    const working = other.advance("1s");

    await standStill();
    hasSlept = nap.isAsleep;

    if (!hasSlept) {
      const known = await listKnown(database, [answer.id]);

      expect(known.preferences).toHaveLength(1);
    }

    const forgetting = web.person({ user: bob }).forget();

    await standStill();
    nap.end();
    await Promise.all([working, forgetting]);

    expect(
      await listKnown(database, [answer.id]),
      `before statement ${statement}`,
    ).toEqual(NOTHING);
  }

  expect(statement).toBeGreaterThan(10);
}, 180_000);

/** One message arrived. Then somebody is forgotten while the other server is before one of its statements, until there is no such statement any more. */
const forgetDuring = async (
  { first }: { first: number },
  begin: (
    world: ReturnType<typeof start>["other"],
    database: MemoryDatabase,
  ) => Promise<unknown>,
) => {
  let hasSlept = true;
  let statement = first;

  while (hasSlept) {
    const { database, nap, web, other } = start();
    const { chat } = web.notify.a;
    const answer = await chat({ to: bob, n: 1 }, none);

    if (answer.status === "limited") {
      throw new Error("Nothing has a limit here");
    }

    await web.advance("1s");
    nap.plan(statement);

    const running = begin(other, database);

    await standStill();
    hasSlept = nap.isAsleep;

    const forgetting = web.person({ user: bob }).forget();

    await standStill();
    nap.end();
    await Promise.all([running, forgetting]);

    expect(
      await listKnown(database, [answer.id]),
      `before statement ${statement}`,
    ).toEqual(NOTHING);

    statement += 1;
  }

  return statement;
};

test.each<Confirmation>([
  { status: "delivered" },
  { status: "address-gone" },
  { status: "complained" },
  { status: "unwanted" },
])(
  "somebody is forgotten while a webhook says $status: nothing about them is left",
  async (confirmation) => {
    const statements = await forgetDuring({ first: 1 }, (other) =>
      other.confirm.post({ id: "r1" }, confirmation),
    );

    expect(statements).toBeGreaterThan(5);
  },
  30_000,
);

test("somebody is forgotten while they open a link to leave: nothing about them is left", async () => {
  const statements = await forgetDuring(
    { first: 1 },
    async (other, database) => {
      const token = await database.transaction(({ tokens }) =>
        tokens.take({
          token: "t1",
          person: who,
          name: "a.letter",
          channel: "post",
        }),
      );

      await other.unsubscribe(token);
    },
  );

  expect(statements).toBeGreaterThan(3);
}, 180_000);

test("somebody is forgotten while they switch something off: nothing about them is left", async () => {
  // Before the first statement, nobody has begun. Then it is a new choice, of somebody who came back.
  const statements = await forgetDuring({ first: 2 }, (other) =>
    other.notify.a.letter.prefer({ to: bob, channels: { post: false } }),
  );

  expect(statements).toBeGreaterThan(3);
}, 180_000);
