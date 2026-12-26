import { Context, Effect } from "effect";
import type { SqlClient } from "effect/sql";
import { InnermostTransaction } from "src/effect/InnermostTransaction";

/** The same Effect without any transaction around it. Whatever it asks the database has a connection of its own. */
export const leaveTransaction = (sql: SqlClient.SqlClient) => {
  const leave = Context.omit(sql.transactionService, InnermostTransaction);

  function run<Value, Failure, Services>(
    effect: Effect.Effect<Value, Failure, Services>,
  ): Effect.Effect<Value, Failure, Services>;

  function run(
    effect: Effect.Effect<unknown, unknown, unknown>,
  ): Effect.Effect<unknown, unknown, unknown> {
    return Effect.updateContext(effect, (services: Context.Context<unknown>) =>
      leave(services),
    );
  }

  return run;
};
