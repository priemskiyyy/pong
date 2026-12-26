import { PgClient } from "@effect/sql-pg";

/** A client for one of the databases of scripts/with-postgres.mjs, whose server is only reached by a socket. */
export const connect = (
  database: string,
  maxConnections = 4,
  names: Pick<
    PgClient.PgClientConfig,
    "transformQueryNames" | "transformResultNames"
  > = {},
) =>
  PgClient.layer({
    ...names,
    path: `${process.env.PGHOST}/.s.PGSQL.${process.env.PGPORT ?? 5432}`,
    username: process.env.PGUSER,
    database,
    maxConnections,
  });
