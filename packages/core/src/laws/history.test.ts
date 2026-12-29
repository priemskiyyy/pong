import { HeldClock } from "src/engine/time/HeldClock";
import { limits, memory, plugin, Pong } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { bob, none, noon, planned } from "src/laws/people.fixture";
import { createPost, postPeople, toPostUser } from "src/laws/small.fixture";
import { waitFor } from "src/laws/waitFor.fixture";
import { waitBefore } from "src/races/app/waitBefore";
import { pong } from "src/sample/pong";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import { startWorld } from "src/testing/startWorld";
import type { Duration } from "src/types/Duration";
import type { Plugin } from "src/types/Plugin";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

/** How much was cleaned up each time. */
const watchPortions = (database: MemoryDatabase) => {
  const portions: { messages: number; keys: number; paces: number }[] = [];
  const { transaction } = database;

  database.transaction = (run) =>
    transaction((tx) =>
      run({
        ...waitBefore(tx, async () => {}),
        cleanUp: async (which) => {
          const cleaned = await tx.cleanUp(which);

          portions.push(cleaned);

          return cleaned;
        },
      }),
    );

  return portions;
};

const start = (history: Duration = "30d") => {
  const note = pong.notification({
    ...hello,
    channels: { email: "now", inbox: "now" },
    expires: "1d",
  });

  const yearly = pong.notification({
    ...hello,
    channels: { email: "now" },
    again: { after: "300d" },
  });

  const database = new MemoryDatabase();
  const portions = watchPortions(database);

  const world = startWorld(pong.serve({ a: { note, yearly } }), {
    clock: new HeldClock(noon),
    database,
    history,
    people: { user: [bob] },
  });

  return {
    ...world,
    database,
    portions,
    /** Some time later, and a worker looks. */
    wait: async (by: Duration) => {
      await world.advance(by);
      await world.advance("0s");
    },
    /** Messages that arrived just now, straight into the database. */
    insert: (count: number) =>
      database.transaction(async ({ messages }) => {
        for (let n = 0; n < count; n += 1) {
          await messages.insert({
            id: `id ${n}`,
            name: "a.note",
            person: 'user:"bob"',
            key: `key ${n}`,
            data: { n },
            group: null,
            sent: noon.getTime(),
            seen: null,
            trace: null,
          });
        }
      }),
    /** With the data of everybody that is still there. */
    listMessages: () =>
      database.transaction(({ messages }) =>
        messages.find({ names: null, person: null, data: {} }),
      ),
  };
};

const first = { to: bob, n: 1 };

test("after 30 days, nothing is left of a message, and it is still not sent twice", async () => {
  const { notify, wait, outbox, person, listMessages } = start();
  const { note } = notify.a;

  await note(first, none);
  await wait("29d");

  expect(await note.explain(first)).toHaveLength(1);
  expect((await person({ user: bob }).inbox({ max: 9 })).items).toHaveLength(1);

  await wait("2d");

  expect(await note.explain(first)).toEqual([]);
  expect((await person({ user: bob }).inbox({ max: 9 })).items).toEqual([]);
  expect(await listMessages()).toEqual([]);

  // Nobody knows any more what arrived, so not by hand either.
  expect(await note(first, none)).toMatchObject({ status: "duplicate" });
  expect(await note(first, { ...none, only: ["email"] })).toMatchObject({
    status: "duplicate",
  });
  expect(await note(first, planned("2027-02-01T12:00:00Z"))).toMatchObject({
    status: "duplicate",
  });
  await wait("30d");

  expect(outbox.email).toHaveLength(1);
});

test("what waits longer than the history is kept still arrives, and is gone after that", async () => {
  const { notify, wait, outbox, listMessages } = start();

  await notify.a.note(first, planned("2027-02-23T12:00:00Z"));
  await wait("60d");

  expect(await listMessages()).toHaveLength(1);

  await wait("3d");

  expect(outbox.email).toHaveLength(1);
  expect(await listMessages()).toHaveLength(1);

  await wait("31d");

  expect(await listMessages()).toEqual([]);
});

test("the same is new again after the time that its notification says, although its history is gone", async () => {
  const { notify, wait, outbox } = start();

  await notify.a.yearly(first, none);
  await wait("299d");

  expect(await notify.a.yearly(first, none)).toMatchObject({
    status: "duplicate",
  });

  await wait("2d");

  expect(await notify.a.yearly(first, none)).toMatchObject({
    status: "queued",
  });
  await wait("1m");

  expect(outbox.email).toHaveLength(2);
});

test("a key is kept for twelve times as long as the message was, and then the same is new", async () => {
  const { notify, wait } = start("1d");

  await notify.a.note(first, none);
  await wait("2d");
  await wait("11d");

  expect(await notify.a.note(first, none)).toMatchObject({
    status: "duplicate",
  });

  await wait("2d");

  expect(await notify.a.note(first, none)).toMatchObject({ status: "queued" });
});

test("something planned for long after the keys of its time are gone is not sent twice either", async () => {
  const { notify, wait, outbox } = start("1d");
  const { note } = notify.a;

  await note(first, planned("2027-01-23T12:00:00Z"));
  await wait("31d");
  await wait("2d");

  expect(await note.explain(first)).toEqual([]);
  expect(await note(first, none)).toMatchObject({ status: "duplicate" });
  await wait("1d");

  expect(outbox.email).toHaveLength(1);
});

test("a lot is over at the same time: it is cleaned up in small portions, and nothing is left", async () => {
  const { wait, listMessages, portions, insert } = start();

  await insert(1100);
  await wait("31d");

  expect(await listMessages()).toEqual([]);
  expect(portions.map(({ messages }) => messages)).toEqual([0, 500, 500, 100]);
});

test("a thousand addresses had a speed of their own: they are cleaned up in small portions, too", async () => {
  const { wait, portions, database } = start();

  await database.transaction(async ({ pace }) => {
    for (let n = 0; n < 1100; n += 1) {
      await pace.write({ name: `${n}`, free: noon.getTime(), person: null });
    }
  });
  await wait("31d");

  expect(portions.map(({ paces }) => paces)).toEqual([0, 500, 500, 100]);
});

test("without a history, everything stays", async () => {
  const database = new MemoryDatabase();
  const note = pong.notification({ ...hello, channels: { email: "now" } });

  const { notify, advance } = startWorld(pong.serve({ a: { note } }), {
    clock: new HeldClock(noon),
    database,
    people: { user: [bob] },
  });

  await notify.a.note(first, none);
  await advance("3000d");
  await advance("0s");

  expect(await notify.a.note.explain(first)).toHaveLength(1);
});

/** An app that really has this store, and not a world of a test. */
const startReal = ({
  history = "30d",
  database = new MemoryDatabase(),
}: {
  history?: Duration;
  database?: MemoryDatabase;
} = {}) => {
  const { transaction, join } = database;
  const { post, received } = createPost();

  const store: ReturnType<typeof memory> = {
    "~pong": { type: "store", transaction, join, history },
  };

  const create = (plugins: Plugin<string, never>[] = []) =>
    new Pong({
      store,
      channels: { post },
      people: postPeople,
      plugins,
      mode: "live",
    });

  const app = create();
  const note = app.notification({ ...hello, channels: { post: "now" } });

  return { app, create, received, served: app.serve({ a: { note } }) };
};

/** Something that is long over by the clock of this computer. */
const writeOld = async () => {
  const database = new MemoryDatabase();
  const { served } = startReal({ database });

  const { notify, advance } = startWorld(served, {
    clock: new HeldClock(noon),
    database,
    people: { user: [toPostUser(bob.id)] },
  });

  await notify.a.note(first, none);
  await advance("1m");

  return {
    database,
    count: () =>
      database.transaction(async ({ messages }) => {
        const found = await messages.find({
          names: null,
          person: null,
          data: {},
        });

        return found.length;
      }),
  };
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-02-23T12:00:00Z") });
});

afterEach(() => {
  vi.useRealTimers();
});

test("a worker that runs once cleans up, too, and one that has nobody to clean up after rests", async () => {
  const { database, count } = await writeOld();
  const { served, received } = startReal({ database });

  expect(await count()).toBe(1);

  await served.notify.a.note({ to: bob, n: 2 }, none);
  await served.worker.run();

  expect(received).toHaveLength(1);
  // Only the new one.
  expect(await count()).toBe(1);
});

test("a worker that stays cleans up, too", async () => {
  const { database, count } = await writeOld();
  const { served } = startReal({ database });
  const started = await served.worker.start();

  if (started.status !== "running") {
    throw started.error;
  }

  await waitFor(async () => {
    expect(await count()).toBe(0);
  });
  await started.stop();
});

test("an error while cleaning up holds nobody up", async () => {
  const { database } = await writeOld();
  const heard = vi.spyOn(console, "error").mockImplementation(() => {});
  const transaction = database.transaction;

  database.transaction = (run) =>
    transaction((tx) =>
      run({
        ...waitBefore(tx, async () => {}),
        cleanUp: async () => {
          throw new Error("The disk is full");
        },
      }),
    );

  const { served, received } = startReal({ database });

  await served.notify.a.note({ to: bob, n: 2 }, none);
  await served.worker.run();

  expect(received).toHaveLength(1);
  expect(heard).toHaveBeenCalledOnce();
  heard.mockRestore();
});

test("whatever has to remember longer than the store is refused", () => {
  const { app, create } = startReal({ history: "2d" });

  expect(() =>
    app.serve({
      a: {
        note: app.notification({
          ...hello,
          channels: { post: "now" },
          group: { by: () => "all", within: "3d" },
        }),
      },
    }),
  ).toThrow(
    "a.note has a group that lasts longer than the history of its store",
  );
  expect(() =>
    app.serve({
      a: {
        note: app.notification({
          ...hello,
          channels: { post: "now" },
          limit: { max: 1, within: "27d" },
        }),
      },
    }),
  ).toThrow(
    "a.note has a limit that counts longer than its store remembers a message",
  );
  expect(() =>
    app.serve({
      a: {
        note: app.notification({
          ...hello,
          channels: { post: "now" },
          again: { after: "27d" },
        }),
      },
    }),
  ).toThrow(
    "a.note may be sent again later than its store remembers a message",
  );
  expect(() =>
    app.serve({
      a: {
        note: app.notification({
          ...hello,
          channels: { post: "now" },
          group: { by: () => "all", within: "2d" },
          limit: { max: 1, within: "26d" },
          again: { after: "26d" },
        }),
      },
    }),
  ).not.toThrow();
  expect(() => create([limits({ max: 1, within: "3d" })])).toThrow(
    "limits() counts longer than the history of the store",
  );
  expect(() => create([limits({ max: 1, within: "2d" })])).not.toThrow();
  expect(() => startReal({ history: "59m" })).toThrow(
    "The history of this store is shorter than an hour",
  );
});

test("a plugin that counts further back than the store remembers sends nothing, and you hear of it", async () => {
  const { create, received } = startReal({ history: "2d" });
  const errors: unknown[] = [];

  const app = create([
    plugin({
      name: "own",
      before: async ({ sent }) => {
        await sent.count("3d");

        return { status: "go" };
      },
    }),
    plugin({
      name: "listening",
      after: (event) => {
        if (event.type === "threw") {
          errors.push(event.error);
        }
      },
    }),
  ]);

  const note = app.notification({ ...hello, channels: { post: "now" } });
  const { notify, worker } = app.serve({ a: { note } });

  await notify.a.note(first, none);
  await worker.run();

  expect(received).toEqual([]);
  expect(errors).toMatchObject([
    { message: "A plugin counts longer than the history of the store: 3d" },
  ]);
});
