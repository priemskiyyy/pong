import type { Duration } from "@priemskiyyy/pong";
import type { PongFailure } from "@priemskiyyy/pong/effect";
import { PongStore } from "@priemskiyyy/pong/effect";
import { Effect, Layer } from "effect";
import type { SqlClient } from "effect/sql";
import { createStore } from "src/createStore";
import { connectSql } from "src/effect/connectSql";
import { leaveTransaction } from "src/effect/leaveTransaction";
import { readClient } from "src/effect/readClient";
import { runInside } from "src/effect/runInside";
import { toFailure } from "src/effect/toFailure";

const HISTORY = "30d";

/**
 * Keeps notifications in the Postgres that your `SqlClient` talks to. Whatever you send inside of `sql.withTransaction` commits with it, or is never sent. What is over is deleted after 30 days, or after the `history` that you give it.
 *
 * @example
 * ```ts
 * const StoreLive = PongSql.layer().pipe(Layer.provide(DatabaseLive));
 *
 * const program = PongSql.migrate.pipe(Effect.andThen(Layer.launch(Notify.worker)));
 * ```
 */
export const PongSql = {
  layer: ({ history = HISTORY }: { history?: Duration } = {}): Layer.Layer<
    PongStore,
    PongFailure,
    SqlClient.SqlClient
  > =>
    Layer.effect(
      PongStore,
      Effect.map(readClient, (sql) => ({
        open: (caller) => createStore(connectSql(sql, caller), history),
        outside: leaveTransaction(sql),
      })),
    ),
  /** Creates or updates the tables, in a schema called `pong`. Several servers may do it at the same time. */
  migrate: Effect.flatMap(readClient, (sql) =>
    runInside((caller) =>
      createStore(connectSql(sql, caller), HISTORY).migrate(),
    ).pipe(Effect.catch(toFailure)),
  ),
};
