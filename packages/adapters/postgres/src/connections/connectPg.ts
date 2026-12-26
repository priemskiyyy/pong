import { readRows } from "src/rows/readRows";
import type { Connection } from "src/types/internal/Connection";
import type { PoolClient } from "src/types/internal/PoolClient";
import type { Query } from "src/types/internal/Query";
import type { PgClient } from "src/types/PgClient";
import type { PgPool } from "src/types/PgPool";

const createQuery =
  (client: PgClient): Query =>
  async (statement, values = []) =>
    readRows(await client.query(statement, values));

/** The statement that was running hears of it, too. Without a listener, a connection that breaks ends the process. */
const ignore = () => {};

/** With a promise, nobody would listen to a new connection for a moment. One that breaks right then ends the process, too. */
const connect = (pool: PgPool) =>
  new Promise<PoolClient>((resolve, reject) => {
    pool.connect((error, client) => {
      if (client === undefined) {
        reject(error ?? new Error("pg gave no connection"));

        return;
      }

      client.on("error", ignore);
      resolve(client);
    });
  });

export const connectPg = (pool: PgPool): Connection<PgClient> => ({
  transaction: async (run) => {
    const client = await connect(pool);

    try {
      await client.query("begin isolation level read committed");

      const value = await run(createQuery(client));

      await client.query("commit");
      client.off("error", ignore);
      client.release();

      return value;
    } catch (error) {
      const isUsable = await client.query("rollback").then(
        () => true,
        () => false,
      );

      client.off("error", ignore);
      client.release(!isUsable);

      throw error;
    }
  },
  canRepeat: true,
  join: createQuery,
});
