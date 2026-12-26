import { testStore } from "@priemskiyyy/pong/testing";
import { sql as statement } from "drizzle-orm";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePostgresJs } from "drizzle-orm/postgres-js";
import createSql from "postgres";
import { postgres } from "src/postgres";
import { runInTransaction } from "src/runs/runInTransaction";
import { createDatabase } from "src/testing/database.fixture";
import { afterAll, beforeAll, describe, test } from "vitest";

const database = await createDatabase();
const { pool, name } = database;
const sql = createSql({ database: name, onnotice: () => {} });
const role = `${name}_app`;
const poolOfApp = database.openPool(role);

beforeAll(async () => {
  await postgres({ pool }).migrate();
  await pool.query(`
    create role ${role} login;
    grant usage on schema pong to ${role};
    grant select, insert, update, delete on all tables in schema pong to ${role};
  `);
});

afterAll(async () => {
  await sql.end();
  await pool.query(`drop owned by ${role}; drop role ${role};`);
  await database.end();
});

describe("pg", () => {
  testStore({
    test,
    create: async () => {
      await database.empty();

      return {
        store: postgres({ pool }),
        transaction: database.transaction,
        dispose: async () => {},
      };
    },
  });
});

describe("pg, as a role that may not create anything", () => {
  testStore({
    test,
    create: async () => {
      const store = postgres({ pool: poolOfApp });

      await database.empty();
      await store.migrate();

      return {
        store,
        transaction: (run) => runInTransaction(poolOfApp, run),
        dispose: async () => {},
      };
    },
  });
});

describe("postgres.js", () => {
  testStore({
    test,
    create: async () => {
      await database.empty();

      return {
        store: postgres({ sql }),
        transaction: async (run) => {
          await sql.begin(run);
        },
        dispose: async () => {},
      };
    },
  });
});

describe("Drizzle over pg", () => {
  const db = drizzlePg(pool);

  testStore({
    test,
    create: async () => {
      await database.empty();

      return {
        store: postgres({ db, sql: statement }),
        transaction: (run) => db.transaction(run),
        dispose: async () => {},
      };
    },
  });
});

describe("Drizzle over postgres.js", () => {
  const db = drizzlePostgresJs(sql);

  testStore({
    test,
    create: async () => {
      await database.empty();

      return {
        store: postgres({ db, sql: statement }),
        transaction: (run) => db.transaction(run),
        dispose: async () => {},
      };
    },
  });
});
