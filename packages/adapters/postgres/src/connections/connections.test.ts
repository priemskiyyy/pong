import { sql as statement } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import createSql from "postgres";
import { connectDrizzle } from "src/connections/connectDrizzle";
import { connectPg } from "src/connections/connectPg";
import { connectPostgresJs } from "src/connections/connectPostgresJs";
import { createDatabase } from "src/testing/database.fixture";
import type { Query } from "src/types/internal/Query";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";

// Whoever keeps a connection makes the next one wait for ever.
vi.setConfig({ testTimeout: 10_000, hookTimeout: 10_000 });

const database = await createDatabase();
const { pool, name } = database;
const sql = createSql({ database: name, onnotice: () => {} });

const renaming = createSql({
  database: name,
  transform: createSql.pascal,
  onnotice: () => {},
});

/** Nobody listens to a connection that Drizzle has taken out of its pool. If it breaks, the process ends, so the app has to do this. */
const listening = new Pool({ database: name, allowExitOnIdle: true });

listening.on("connect", (client) => {
  client.on("error", () => {});
});

beforeAll(async () => {
  await pool.query("create table note (text text)");
});

afterAll(async () => {
  await sql.end();
  await renaming.end();
  await listening.end();
  await database.end();
});

const write = async (query: Query, text: string) => {
  await query("insert into note values ($1::text)", [text]);
};

const count = async (query: Query, text: string) => {
  const [found] = await query(
    "select count(*)::text as row from note where text = $1::text",
    [text],
  );

  return found;
};

/** What a restart of the server does to a connection. */
const cut = async (query: Query) => {
  const [id] = await query("select pg_backend_pid()::text as row");

  await pool.query("select pg_terminate_backend($1::text::int)", [`${id}`]);
};

describe.each([
  { driver: "pg", connection: connectPg(pool) },
  { driver: "postgres.js", connection: connectPostgresJs(sql) },
  {
    driver: "postgres.js that renames every column",
    connection: connectPostgresJs(renaming),
  },
  {
    driver: "Drizzle",
    connection: connectDrizzle({ db: drizzle(listening), sql: statement }),
  },
])("$driver", ({ driver, connection: { transaction } }) => {
  test("an error takes back what was written, and comes out as it is", async () => {
    const error = new Error("The code of the app");

    const failing = transaction(async (query) => {
      await write(query, driver);

      throw error;
    });

    await expect(failing).rejects.toBe(error);
    expect(await transaction((query) => count(query, driver))).toBe(0);
  });

  test("the connection breaks in the middle: nothing is written, and the next transaction has another one", async () => {
    const breaking = transaction(async (query) => {
      await write(query, driver);
      await cut(query);
      await write(query, driver);
    });

    await expect(breaking).rejects.toThrow();
    expect(await transaction((query) => count(query, driver))).toBe(0);
  });

  test("no connection is kept, however often something fails", async () => {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const breaking = transaction(async (query) => {
        await query("select no such thing");
      });

      await expect(breaking).rejects.toThrow();
    }

    expect(await transaction((query) => count(query, driver))).toBe(0);
  });
});
