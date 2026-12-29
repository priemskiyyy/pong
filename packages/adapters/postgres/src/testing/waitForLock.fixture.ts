import type { Pool } from "pg";
import { sleep } from "src/runs/sleep";

/** Until one of the connections waits for a lock of another one. */
export const waitForLock = async (pool: Pool) => {
  for (;;) {
    const { rowCount } = await pool.query(
      `select from pg_stat_activity
      where datname = current_database() and wait_event_type = 'Lock'`,
    );

    if (rowCount !== 0) {
      return;
    }

    await sleep(5);
  }
};
