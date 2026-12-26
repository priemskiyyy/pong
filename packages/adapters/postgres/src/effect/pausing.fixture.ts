import { Effect, Latch, Layer } from "effect";
import { SqlClient } from "effect/sql";
import { connect } from "src/effect/client.fixture";
import { pretend } from "src/testing/pretend.fixture";

type Unsafe = SqlClient.SqlClient["unsafe"];

/** A real client that can hold what Pong does after one of its statements, until a test has done something else. */
export const createPausing = (database: string) => {
  const reached = Latch.makeUnsafe();
  const released = Latch.makeUnsafe();
  let left = Number.POSITIVE_INFINITY;

  const layer = Layer.effect(
    SqlClient.SqlClient,
    Effect.map(SqlClient.SqlClient, (sql) => {
      const unsafe = (statement: string, values?: unknown[]) =>
        Effect.suspend(() => {
          left -= 1;

          const run = sql.unsafe(statement, values);

          if (left !== 0) {
            return run;
          }

          return Effect.tap(run, () =>
            Effect.andThen(reached.open, released.await),
          );
        });

      // The methods of a client hang on a function, so that is copied, and not only what it has.
      return Object.assign(sql.withoutTransforms(), {
        unsafe: pretend<Unsafe>(unsafe),
      });
    }),
  ).pipe(Layer.provide(connect(database)));

  return {
    layer,
    /** Counts from here. */
    pauseAfter: (statements: number) => {
      left = statements;
      reached.closeUnsafe();
      released.closeUnsafe();
    },
    reached: reached.await,
    release: released.open,
  };
};
