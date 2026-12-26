import type { Duration } from "@priemskiyyy/pong";
import { requireTransaction } from "src/connections/requireTransaction";
import { hasCode } from "src/hasCode";
import { migrate } from "src/migrations/migrate";
import { createTransaction } from "src/store/createTransaction";
import type { Connection } from "src/types/internal/Connection";
import type { Query } from "src/types/internal/Query";
import type { PostgresStore } from "src/types/PostgresStore";
import { withAdvice } from "src/withAdvice";

const ATTEMPTS = 10;

/** A deadlock, a conflict of two transactions, or a lock that did not come. Nothing of it was written. */
const REPEATABLE = ["40P01", "40001", "55P03"];

export const createStore = <Transaction>(
  connection: Connection<Transaction>,
  history: Duration,
): PostgresStore<Transaction> => {
  const canRepeat = (error: unknown) =>
    connection.canRepeat && hasCode(error, REPEATABLE);

  /** Whoever loses against another transaction starts again. */
  const transaction = async <Value>(
    run: (query: Query) => Promise<Value>,
  ): Promise<Value> => {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await connection.transaction(run);
      } catch (error) {
        if (!canRepeat(error) || attempt === ATTEMPTS) {
          throw error;
        }
      }
    }
  };

  return {
    "~pong": {
      type: "store",
      transaction: (run) =>
        transaction((query) => run(createTransaction(withAdvice(query)))),
      join: (outer) =>
        createTransaction(
          withAdvice(requireTransaction(connection.join(outer))),
        ),
      history,
    },
    migrate: () => transaction(migrate),
  };
};
