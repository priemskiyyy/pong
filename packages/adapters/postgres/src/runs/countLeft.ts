import type { Pool } from "pg";

/** How many deliveries are not over. */
export const countLeft = async (pool: Pool) => {
  const { rows } = await pool.query<{ left: number }>(
    "select count(*)::int as left from pong.delivery where state <> 'done'",
  );

  return rows[0]?.left ?? 0;
};
