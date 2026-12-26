import { Client, Pool } from "pg";
import { runInTransaction } from "src/runs/runInTransaction";
import type { PgClient } from "src/types/PgClient";

let count = 0;

const run = async (statement: string) => {
  const client = new Client();

  await client.connect();

  try {
    await client.query(statement);
  } finally {
    await client.end();
  }
};

/** An empty database of its own. The server is the one that scripts/with-postgres.mjs started. */
export const createDatabase = async () => {
  if (process.env.PGHOST === undefined) {
    throw new Error("Run it with: pnpm test:postgres");
  }

  count += 1;

  const name = `pong_${process.pid}_${count}`;

  await run(`create database ${name}`);

  const pools: Pool[] = [];

  const openPool = (user?: string) => {
    const pool = new Pool({
      database: name,
      allowExitOnIdle: true,
      idleTimeoutMillis: 500,
      ...(user !== undefined && { user }),
    });

    pools.push(pool);

    return pool;
  };

  const pool = openPool();

  return {
    name,
    pool,
    /** Its connections are closed with the database. */
    openPool,
    empty: () =>
      pool.query(
        `truncate pong.message, pong.delivery, pong.delivery_message, pong.history, pong.preference, pong.token, pong.pace, pong.batch`,
      ),
    transaction: (run: (client: PgClient) => Promise<void>) =>
      runInTransaction(pool, run),
    end: async () => {
      for (const one of pools) {
        // `pg` does not wait until its connections are really gone, so the drop can still meet one.
        one.on("error", () => {});
        await one.end();
      }

      await run(`drop database ${name} with (force)`);
    },
  };
};
