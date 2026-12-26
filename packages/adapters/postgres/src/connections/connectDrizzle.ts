import { readRows } from "src/rows/readRows";
import type { DrizzleDatabase } from "src/types/DrizzleDatabase";
import type { DrizzleSql } from "src/types/DrizzleSql";
import type { DrizzleTransaction } from "src/types/DrizzleTransaction";
import type { Connection } from "src/types/internal/Connection";
import type { Query } from "src/types/internal/Query";

const PLACE = /\$(\d+)/g;

/** Drizzle counts the places itself. So the text is cut at each `$1`, and its value goes in between, as in a template. */
const build = <Statement>(
  sql: DrizzleSql<Statement>,
  statement: string,
  values: (string | null)[],
) => {
  const strings = statement.split(/\$\d+/);

  const inside = [...statement.matchAll(PLACE)].map(
    ([, place]) => values[Number.parseInt(`${place}`, 10) - 1],
  );

  return sql(Object.assign(strings, { raw: strings }), ...inside);
};

export const connectDrizzle = <Statement>({
  db,
  sql,
}: {
  db: DrizzleDatabase<Statement>;
  sql: DrizzleSql<Statement>;
}): Connection<DrizzleTransaction<Statement>> => {
  const createQuery =
    (transaction: DrizzleTransaction<Statement>): Query =>
    async (statement, values = []) =>
      readRows(await transaction.execute(build(sql, statement, values)));

  return {
    transaction: (run) =>
      db.transaction((transaction) => run(createQuery(transaction)), {
        isolationLevel: "read committed",
      }),
    canRepeat: true,
    join: createQuery,
  };
};
