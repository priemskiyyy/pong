import { PongFailure } from "@priemskiyyy/pong/effect";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";

/** The client of the app, if it talks to Postgres. */
export const readClient = Effect.flatMap(SqlClient.SqlClient, (sql) => {
  const isPostgres = sql.onDialectOrElse({
    pg: () => true,
    orElse: () => false,
  });

  if (!isPostgres) {
    return Effect.fail(
      new PongFailure({
        code: "INVALID_CONFIGURATION",
        message: "PongSql needs a SqlClient for Postgres, such as PgClient",
      }),
    );
  }

  return Effect.succeed(sql);
});
