import type { PoolClient } from "src/types/internal/PoolClient";

/**
 * What Pong uses of a `Pool` from `pg`.
 *
 * @example
 * ```ts
 * const pool: PgPool = new Pool({ connectionString });
 * ```
 */
export type PgPool = {
  /** A single `Client` does not have it, and it is too little for workers. */
  totalCount: number;
  connect(
    callback: (
      error: Error | undefined,
      client: PoolClient | undefined,
    ) => void,
  ): void;
};
