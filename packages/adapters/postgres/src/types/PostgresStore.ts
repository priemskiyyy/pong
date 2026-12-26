import type { Store } from "@priemskiyyy/pong";

/**
 * A store in Postgres. `migrate()` creates or updates its tables, in a schema called `pong`.
 *
 * @example
 * ```ts
 * const store: PostgresStore<PgClient> = postgres({ pool });
 *
 * await store.migrate();
 * ```
 */
export type PostgresStore<Transaction> = Store<Transaction> & {
  migrate: () => Promise<void>;
};
