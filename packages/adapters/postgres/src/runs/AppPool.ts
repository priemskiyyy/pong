import type { PgClient } from "src/types/PgClient";

/** What an app uses of its pool. */
export type AppPool = {
  connect(): Promise<PgClient & { release(isBroken?: boolean): void }>;
};
