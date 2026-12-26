import type { Duration } from "@priemskiyyy/pong";
import { connectDrizzle } from "src/connections/connectDrizzle";
import { connectPg } from "src/connections/connectPg";
import { connectPostgresJs } from "src/connections/connectPostgresJs";
import { createStore } from "src/createStore";
import type { DrizzleDatabase } from "src/types/DrizzleDatabase";
import type { DrizzleSql } from "src/types/DrizzleSql";
import type { DrizzleTransaction } from "src/types/DrizzleTransaction";
import type { PgClient } from "src/types/PgClient";
import type { PgPool } from "src/types/PgPool";
import type { PostgresJs } from "src/types/PostgresJs";
import type { PostgresJsTransaction } from "src/types/PostgresJsTransaction";
import type { PostgresStore } from "src/types/PostgresStore";

/**
 * Keeps notifications in the Postgres of your app, so that they commit with your own transaction. Give it what you talk to your database with, and `tx` takes a transaction of that. What is over is deleted after 30 days, or after the `history` that you give it.
 *
 * @example
 * ```ts
 * const store = postgres({ pool }); // pg
 * const store = postgres({ sql }); // postgres.js
 * const store = postgres({ db, sql }); // Drizzle, with the sql of drizzle-orm
 *
 * await store.migrate();
 * ```
 */
export function postgres(options: {
  pool: PgPool;
  history?: Duration;
}): PostgresStore<PgClient>;

export function postgres<Statement>(options: {
  db: DrizzleDatabase<Statement>;
  sql: DrizzleSql<Statement>;
  history?: Duration;
}): PostgresStore<DrizzleTransaction<Statement>>;

export function postgres(options: {
  sql: PostgresJs;
  history?: Duration;
}): PostgresStore<PostgresJsTransaction>;

export function postgres<Statement>(
  options: { history?: Duration } & (
    | { pool: PgPool }
    | { db: DrizzleDatabase<Statement>; sql: DrizzleSql<Statement> }
    | { sql: PostgresJs }
  ),
): PostgresStore<
  PgClient & DrizzleTransaction<Statement> & PostgresJsTransaction
> {
  const { history = "30d" } = options;

  if ("pool" in options) {
    return createStore(connectPg(options.pool), history);
  }

  if ("db" in options) {
    return createStore(connectDrizzle(options), history);
  }

  return createStore(connectPostgresJs(options.sql), history);
}
