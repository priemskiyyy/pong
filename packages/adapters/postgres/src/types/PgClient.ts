/**
 * One connection of `pg`, inside a transaction. This is what `tx` takes. A pool is refused, because it may run every statement on another connection.
 *
 * @example
 * ```ts
 * const tx: PgClient = await pool.connect();
 * ```
 */
export type PgClient = {
  query(text: string, values?: unknown[]): Promise<{ rows: unknown[] }>;
  totalCount?: "a pool is no transaction, pass a client of it after begin";
};
