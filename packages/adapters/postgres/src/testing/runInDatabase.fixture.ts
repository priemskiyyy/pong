import type { MemoryDatabase } from "src/testing/MemoryDatabase.fixture";
import type { PgClient } from "src/types/PgClient";

/** Stands in for the one of the core, too. */
export const runInDatabase = (
  database: MemoryDatabase,
  run: (tx: PgClient) => Promise<void>,
) => database.runAsApp(run);
