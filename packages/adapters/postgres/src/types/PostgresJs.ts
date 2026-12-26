import type { PostgresJsTransaction } from "src/types/PostgresJsTransaction";

/**
 * What Pong uses of `sql` from postgres.js.
 *
 * @example
 * ```ts
 * const sql: PostgresJs = postgres(connectionString);
 * ```
 */
export type PostgresJs = {
  begin(
    options: string,
    run: (transaction: PostgresJsTransaction) => Promise<void>,
  ): PromiseLike<unknown>;
};
