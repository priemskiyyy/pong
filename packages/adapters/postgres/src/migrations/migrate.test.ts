import type { Store } from "@priemskiyyy/pong";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { postgres } from "src/postgres";
import { createDatabase } from "src/testing/database.fixture";
import { expect, onTestFinished, test } from "vitest";

const create = async () => {
  const database = await createDatabase();

  onTestFinished(() => database.end());

  return database;
};

const readAnything = (store: Store<never>) =>
  store["~pong"].transaction(({ messages }) => messages.read(["1"]));

test("several servers start at the same time: the tables are created once", async () => {
  const { pool } = await create();
  const stores = Array.from({ length: 5 }, () => postgres({ pool }));

  await Promise.all(stores.map((store) => store.migrate()));

  const { rows } = await pool.query(
    "select id from pong.migration order by id",
  );

  expect(rows).toEqual([{ id: 1 }]);
});

test("the next start changes nothing", async () => {
  const { pool } = await create();
  const store = postgres({ pool });

  await store.migrate();
  await store["~pong"].transaction(({ pace }) =>
    pace.write({ name: "email", free: 7000, person: null }),
  );
  await store.migrate();

  expect(
    await store["~pong"].transaction(({ pace }) => pace.read("email")),
  ).toEqual({ free: 7000 });
});

test("nobody has run migrate(): the error says so, whatever talks to Postgres", async () => {
  const { pool, transaction } = await create();
  const store = postgres({ pool });

  const advice = {
    name: "PongError",
    code: "INVALID_CONFIGURATION",
    message:
      "The tables of Pong are missing or too old. Run migrate() of your store before the app starts",
  };

  await expect(readAnything(store)).rejects.toMatchObject(advice);
  await expect(
    readAnything(postgres({ db: drizzle(pool), sql })),
  ).rejects.toMatchObject(advice);
  await expect(
    transaction(async (tx) => {
      await store["~pong"].join(tx).messages.read(["1"]);
    }),
  ).rejects.toMatchObject(advice);
});
