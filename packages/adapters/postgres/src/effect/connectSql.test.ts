import { expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { connect } from "src/effect/client.fixture";
import { connectSql } from "src/effect/connectSql";
import { createDatabase } from "src/testing/database.fixture";
import { afterAll } from "vitest";

const database = await createDatabase();
const { name } = database;

/** What Pong sees in a transaction of its own, with the client of this app. */
const look = (statement: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const services = yield* Effect.context<never>();

    const connection = connectSql(sql, {
      services,
      run: Effect.runPromiseWith(services),
    });

    return yield* Effect.promise(() =>
      connection.transaction((query) => query(statement)),
    );
  });

afterAll(() => database.end());

it.live("no setting of the client changes what comes back", () => {
  const shout = (name: string) => name.toUpperCase();

  return Effect.gen(function* () {
    expect(yield* look(`select '{"due_at":1}' as row`)).toEqual([
      { due_at: 1 },
    ]);
  }).pipe(
    Effect.provide(
      connect(name, 1, {
        transformQueryNames: shout,
        transformResultNames: shout,
      }),
    ),
  );
});

it.live("Pong reads what is committed, however strict the app is", () =>
  Effect.gen(function* () {
    const found = yield* look(
      "select to_json(current_setting('transaction_isolation'))::text as row",
    );

    expect(found).toEqual(["read committed"]);
  }).pipe(
    Effect.provideService(
      SqlClient.BeginTransaction,
      "BEGIN ISOLATION LEVEL SERIALIZABLE",
    ),
    Effect.provide(connect(name, 1)),
  ),
);
