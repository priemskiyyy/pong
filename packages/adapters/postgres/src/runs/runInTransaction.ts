import type { AppPool } from "src/runs/AppPool";
import type { PgClient } from "src/types/PgClient";

/** The error of the app counts, and not that a broken connection cannot roll back. Nobody gets such a connection again. */
export const runInTransaction = async (
  pool: AppPool,
  run: (client: PgClient) => Promise<void>,
) => {
  const client = await pool.connect();

  try {
    await client.query("begin");
    await run(client);
    await client.query("commit");
  } catch (error) {
    const [rollback] = await Promise.allSettled([client.query("rollback")]);

    client.release(rollback.status === "rejected");

    throw error;
  }

  client.release();
};
