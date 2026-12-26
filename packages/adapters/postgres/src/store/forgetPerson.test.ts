import type { StoredDelivery } from "@priemskiyyy/pong";
import { channel, link, Pong } from "@priemskiyyy/pong";
import { connectPg } from "src/connections/connectPg";
import { createStore } from "src/createStore";
import { postgres } from "src/postgres";
import { countHalves } from "src/runs/countHalves";
import { sleep } from "src/runs/sleep";
import { createTransaction } from "src/store/createTransaction";
import { createDatabase } from "src/testing/database.fixture";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { z } from "zod";

const database = await createDatabase();
const { pool } = database;
const connection = connectPg(pool);
const store = postgres({ pool });

beforeAll(() => store.migrate());
beforeEach(() => database.empty());
afterAll(() => database.end());

const bob = { id: "bob" };
const person = 'user:"bob"';

/** Until one of the connections waits for a lock of another one. */
const waitForLock = async () => {
  for (;;) {
    const { rowCount } = await pool.query(
      `select from pg_stat_activity
      where datname = current_database() and wait_event_type = 'Lock'`,
    );

    if (rowCount !== 0) {
      return;
    }

    await sleep(5);
  }
};

type Visit = { statement: number; come: () => Promise<unknown> };

/** Forgets Bob, and right before one of its statements somebody else comes, who is done or waits before it goes on. `false`: it has no such statement. */
const forgetWith = async ({ statement, come }: Visit) => {
  const visits: Promise<unknown>[] = [];
  let count = 0;

  const watched = createStore(
    {
      ...connection,
      transaction: (run) =>
        connection.transaction((query) =>
          run(async (text, values) => {
            count += 1;

            if (count === statement) {
              const visit = come();

              visits.push(visit);
              await Promise.race([visit, waitForLock()]);
            }

            return query(text, values);
          }),
        ),
    },
    "90d",
  );

  await watched["~pong"].transaction(({ forget }) => forget(person));
  await Promise.all(visits);

  return visits.length > 0;
};

/** Once for every statement, each time with an empty database. */
const forgetEverywhere = async (
  begin: () => Promise<Visit["come"]>,
  after: (statement: string) => Promise<void>,
) => {
  let statement = 0;
  let hasCome = true;

  while (hasCome) {
    statement += 1;
    await database.empty();

    hasCome = await forgetWith({ statement, come: await begin() });
    await after(`before statement ${statement}`);
  }

  expect(statement).toBeGreaterThan(3);
};

const startApp = () => {
  const toBob = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    send: async () => ({ status: "submitted" }),
  });

  const pong = new Pong({
    store,
    channels: { email: toBob, push: toBob },
    people: {
      user: async (ids: string[]) =>
        ids.map((id) => ({
          id,
          locale: "en",
          zone: "UTC",
          addresses: { email: id, push: id },
        })),
    },
    plugins: [],
    mode: "live",
  });

  const chat = pong.notification({
    kind: "activity",
    to: "user",
    access: "everyone",
    data: { text: z.string(), room: z.string() },
    group: { by: ({ room }) => room, within: "1h" },
    channels: { email: "now", push: "now" },
    content: ({ all }) => ({
      title: all.map(({ text }) => text).join("+"),
      text: "",
      opens: link("https://acme.example"),
    }),
  });

  const { notify, worker } = pong.serve({ app: { chat } });

  return { chat: notify.app.chat, worker };
};

test.each(["kitchen", "garden"])(
  "somebody writes into the %s while Bob is forgotten, who knows the kitchen: that message is there as a whole, or not at all",
  async (room) => {
    const { chat, worker } = startApp();

    await forgetEverywhere(
      async () => {
        // The first one has left, and the second one waits for its window.
        await chat({ to: bob, text: "one", room: "kitchen" }, { tx: "none" });
        await worker.run();
        await chat({ to: bob, text: "two", room: "kitchen" }, { tx: "none" });

        return () => chat({ to: bob, text: "three", room }, { tx: "none" });
      },
      async (statement) => {
        const { rows } = await pool.query<{ text: string }>(
          "select data ->> 'text' as text from pong.message",
        );

        expect(await countHalves(pool), statement).toEqual({});
        expect(["", "three"], statement).toContain(
          rows.map(({ text }) => text).join(" "),
        );
      },
    );
  },
);

test("somebody is still writing into the same group when Bob is forgotten: nothing is left", async () => {
  const { chat, worker } = startApp();

  await chat({ to: bob, text: "one", room: "kitchen" }, { tx: "none" });
  await worker.run();
  await chat({ to: bob, text: "two", room: "kitchen" }, { tx: "none" });

  let forgetting: Promise<unknown> = Promise.resolve();

  await database.transaction(async (tx) => {
    await chat({ to: bob, text: "three", room: "kitchen" }, { tx });

    forgetting = store["~pong"].transaction(({ forget }) => forget(person));
    await sleep(200);
  });
  await forgetting;

  const { rowCount } = await pool.query("select from pong.message");

  expect(rowCount).toBe(0);
  expect(await countHalves(pool)).toEqual({});
});

const toDelivery = (id: string): StoredDelivery => ({
  id,
  notification: { name: "a.b", kind: "activity" },
  channel: "push",
  person,
  group: null,
  unless: null,
  start: 1000,
  due: 1000,
  waits: { for: "time" },
  tries: 0,
  lifecycle: { state: "pending" },
  messages: [],
  copy: null,
});

test("whoever needs an old and a new delivery of Bob while he is forgotten does not die of a deadlock", async () => {
  await forgetEverywhere(
    async () => {
      await connection.transaction(async (query) => {
        await createTransaction(query).deliveries.write(toDelivery("old"));
      });

      return async () => {
        await connection.transaction(async (query) => {
          await createTransaction(query).deliveries.write(toDelivery("new"));
        });
        await connection.transaction(async (query) => {
          await createTransaction(query).deliveries.lock(["new", "old"]);
        });
      };
    },
    async (statement) => {
      expect(await countHalves(pool), statement).toEqual({});
    },
  );
});
