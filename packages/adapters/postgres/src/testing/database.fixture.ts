import { randomUUID } from "node:crypto";
import { Client, Pool } from "pg";
import { runInTransaction } from "src/runs/runInTransaction";
import type { PgClient } from "src/types/PgClient";

const create = async (name: string) => {
  const client = new Client();

  await client.connect();

  try {
    await client.query(`create database ${name}`);
  } finally {
    await client.end();
  }
};

/**
 * An empty database of its own. The server is the one that scripts/with-postgres.mjs started, and the database goes with it.
 * Postgres makes a checkpoint for each `drop database`, and on a busy machine a test waited 24 seconds for one.
 */
export const createDatabase = async () => {
  if (process.env.PGHOST === undefined) {
    throw new Error("Run it with: pnpm test:postgres");
  }

  const name = `pong_${process.pid}_${randomUUID().replaceAll("-", "")}`;

  await create(name);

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
    /** `end` closes its connections. */
    openPool,
    empty: () =>
      pool.query(
        `truncate pong.message, pong.delivery, pong.delivery_message, pong.history, pong.preference, pong.token, pong.pace, pong.batch`,
      ),
    transaction: (run: (client: PgClient) => Promise<void>) =>
      runInTransaction(pool, run),
    end: async () => {
      for (const one of pools) {
        await one.end();
      }
    },
  };
};
