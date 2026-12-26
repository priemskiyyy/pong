import { Client } from "pg";
import { traffic } from "src/testing/traffic.fixture";
import { onTestFinished } from "vitest";

let watching: Promise<Client> | null = null;

const watch = async () => {
  const client = new Client();

  await client.connect();

  onTestFinished(async () => {
    watching = null;
    await client.end();
  });

  return client;
};

/** How many of the statements of this process wait for a lock of somebody else. */
const countWaiting = async () => {
  if (watching === null) {
    watching = watch();
  }

  const client = await watching;

  const { rowCount } = await client.query(
    `select from pg_stat_activity where datname like $1 and wait_event_type = 'Lock'`,
    [`pong\\_${process.pid}\\_%`],
  );

  return rowCount;
};

/** Stands in for the one of the core. Until everything that is under way to the database waits for a lock, and nothing began or ended while it looked. */
export const standStill = async () => {
  for (;;) {
    await new Promise((resolve) => setImmediate(resolve));

    const { changes } = traffic;
    const waiting = await countWaiting();

    if (traffic.changes === changes && traffic.open === waiting) {
      return;
    }
  }
};
