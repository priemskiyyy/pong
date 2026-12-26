import { stayInside } from "src/connections/stayInside";
import type { Query } from "src/types/internal/Query";

/** Gives a send its name and answers with it. The setting lists every send that began in this transaction, and it ends with the transaction, or with a savepoint that is rolled back. */
const BEGIN = `with send as (select left(gen_random_uuid()::text, 13) as name)
  select to_json(name)::text as row
  from send, set_config(
    'pong.sends', concat(current_setting('pong.sends', true), ' ', name), true
  )`;

/** An app can forget to begin, or it can roll back while a send is still running. Then every other statement would commit alone. So Postgres is asked with each of them, and refuses it as a whole. */
export const requireTransaction = (query: Query): Query => {
  let beginning: Promise<unknown[]> | null = null;

  return async (statement, values = []) => {
    beginning = beginning ?? query(BEGIN);

    const [name] = await beginning;

    return query(stayInside(statement, values.length + 1), [
      ...values,
      `${name}`,
    ]);
  };
};
