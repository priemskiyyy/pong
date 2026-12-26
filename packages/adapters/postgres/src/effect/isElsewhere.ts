import { Context, Option } from "effect";
import type { SqlClient } from "effect/sql";
import { InnermostTransaction } from "src/effect/InnermostTransaction";

/** Whether somebody is in a transaction, but only in one of another client. Pong cannot write in that one. */
export const isElsewhere = (
  sql: SqlClient.SqlClient,
  services: Context.Context<never>,
) => {
  const innermost = Context.get(services, InnermostTransaction);

  if (innermost === undefined) {
    return false;
  }

  return (
    Option.isSome(Context.getOption(services, innermost)) &&
    Option.isNone(Context.getOption(services, sql.transactionService))
  );
};
