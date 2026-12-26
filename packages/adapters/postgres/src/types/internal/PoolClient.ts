import type { PgClient } from "src/types/PgClient";

/** A connection of a pool of `pg` that somebody is using. */
export type PoolClient = PgClient & {
  release(error?: Error | boolean): void;
  on(event: "error", listener: (error: Error) => void): unknown;
  off(event: "error", listener: (error: Error) => void): unknown;
};
