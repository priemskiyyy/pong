import { readRows } from "src/rows/readRows";
import type { Connection } from "src/types/internal/Connection";
import type { Query } from "src/types/internal/Query";
import type { PostgresJs } from "src/types/PostgresJs";
import type { PostgresJsTransaction } from "src/types/PostgresJsTransaction";

const createQuery =
  (transaction: PostgresJsTransaction): Query =>
  async (statement, values = []) =>
    readRows(await transaction.unsafe(statement, values));

export const connectPostgresJs = (
  sql: PostgresJs,
): Connection<PostgresJsTransaction> => ({
  transaction: async <Value>(run: (query: Query) => Promise<Value>) => {
    // `begin` unpacks a list of promises, so its own answer has another type.
    const answers: { value: Value }[] = [];

    await sql.begin("isolation level read committed", async (transaction) => {
      answers.push({ value: await run(createQuery(transaction)) });
    });

    const [answer] = answers;

    if (answer === undefined) {
      throw new TypeError("sql.begin() of postgres.js ran nothing");
    }

    return answer.value;
  },
  canRepeat: true,
  join: createQuery,
});
