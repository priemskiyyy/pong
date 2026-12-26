import { PongError } from "@priemskiyyy/pong";
import type { Caller, RunEffect } from "@priemskiyyy/pong/effect";
import { Context, Effect, Option } from "effect";
import { SqlClient } from "effect/sql";
import { isElsewhere } from "src/effect/isElsewhere";
import { runInside } from "src/effect/runInside";
import { toStoreFailure } from "src/effect/toStoreFailure";
import { readRows } from "src/rows/readRows";
import type { Connection } from "src/types/internal/Connection";
import type { Query } from "src/types/internal/Query";

const createQuery =
  (sql: SqlClient.SqlClient, run: RunEffect): Query =>
  async (statement, values = []) =>
    readRows(
      await run(Effect.mapError(sql.unsafe(statement, values), toStoreFailure)),
    );

/** `run` knows the transaction of whoever called. A new one starts only where there is none, and inside of one it is a savepoint. */
export const connectSql = (
  sql: SqlClient.SqlClient,
  { run, services }: Caller,
): Connection<RunEffect> => ({
  canRepeat: Option.isNone(Context.getOption(services, sql.transactionService)),
  transaction: async (body) => {
    if (isElsewhere(sql, services)) {
      throw new PongError({
        code: "INVALID_CONFIGURATION",
        message:
          "This transaction belongs to another SqlClient than the one that PongSql has, so a rollback would not take the notification back. Give both the same client",
      });
    }

    return run(
      runInside(({ run: inside }) => body(createQuery(sql, inside))).pipe(
        sql.withTransaction,
        Effect.provideService(
          SqlClient.BeginTransaction,
          "BEGIN ISOLATION LEVEL READ COMMITTED",
        ),
        Effect.mapError(toStoreFailure),
      ),
    );
  },
  join: (inside) => createQuery(sql, inside),
});
