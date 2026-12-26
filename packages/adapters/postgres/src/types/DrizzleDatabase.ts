import type { DrizzleTransaction } from "src/types/DrizzleTransaction";

/**
 * What Pong uses of `db` from Drizzle, over any driver for Postgres.
 *
 * @example
 * ```ts
 * const db: DrizzleDatabase<SQL> = drizzle(connectionString);
 * ```
 */
export type DrizzleDatabase<Statement> = {
  transaction<Value>(
    run: (transaction: DrizzleTransaction<Statement>) => Promise<Value>,
    options: { isolationLevel: "read committed" },
  ): Promise<Value>;
};
