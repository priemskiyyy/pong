import type { RunEffect } from "@priemskiyyy/pong/effect";
import { testStore } from "@priemskiyyy/pong/testing";
import { Context, Effect, ManagedRuntime } from "effect";
import { SqlClient } from "effect/sql";
import { createStore } from "src/createStore";
import { connect } from "src/effect/client.fixture";
import { connectSql } from "src/effect/connectSql";
import { postgres } from "src/postgres";
import { createDatabase } from "src/testing/database.fixture";
import { afterAll, beforeAll, describe, test } from "vitest";

const database = await createDatabase();
const { pool, name } = database;

const runtime = ManagedRuntime.make(connect(name, 10));
const sql = await runtime.runPromise(SqlClient.SqlClient);
const services = Context.empty();
const run: RunEffect = (effect) => Effect.runPromise(effect);

beforeAll(() => postgres({ pool }).migrate());

afterAll(async () => {
  await runtime.dispose();
  await database.end();
});

describe("the SqlClient of Effect", () => {
  testStore({
    test,
    create: async () => {
      await database.empty();

      return {
        store: createStore(connectSql(sql, { run, services }), "30d"),
        transaction: (body) =>
          run(
            sql.withTransaction(
              Effect.contextWith((services) =>
                Effect.promise(() => body(Effect.runPromiseWith(services))),
              ),
            ),
          ),
        dispose: async () => {},
      };
    },
  });
});
