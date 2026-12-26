import { PongError } from "@priemskiyyy/pong";
import { hasCode } from "src/hasCode";
import type { Query } from "src/types/internal/Query";

const ADVICE = [
  {
    // No schema, no table, or a column or a type that only a newer version has.
    codes: ["3F000", "42P01", "42703", "42704"],
    message:
      "The tables of Pong are missing or too old. Run migrate() of your store before the app starts",
  },
  {
    // `pong.inside` refused the statement, or postgres.js did before Postgres saw it.
    codes: ["23514", "UNSAFE_TRANSACTION"],
    message:
      'What you passed as tx is not in a transaction, or no longer. Begin one and wait for every send before it ends, or pass "none"',
  },
];

/** Says what to do, where Postgres only says what it did not find. */
export const withAdvice =
  (query: Query): Query =>
  async (statement, values) => {
    try {
      return await query(statement, values);
    } catch (cause) {
      const advice = ADVICE.find(({ codes }) => hasCode(cause, codes));

      if (advice === undefined) {
        throw cause;
      }

      throw new PongError({
        code: "INVALID_CONFIGURATION",
        message: advice.message,
        cause,
      });
    }
  };
