import type { StoreTransaction } from "@priemskiyyy/pong";
import { postgres } from "src/postgres";
import type { AppPool } from "src/runs/AppPool";
import { runInTransaction } from "src/runs/runInTransaction";
import { createDatabase } from "src/testing/database.fixture";
import { followPool } from "src/testing/followPool.fixture";
import { traffic } from "src/testing/traffic.fixture";
import type { PgClient } from "src/types/PgClient";
import type { PostgresStore } from "src/types/PostgresStore";
import { afterAll, onTestFinished } from "vitest";

type Ready = {
  store: PostgresStore<PgClient>;
  database: Awaited<ReturnType<typeof createDatabase>>;
  app: AppPool;
};

const free: Ready[] = [];

// Nobody else can use them, and those of all files together take gigabytes. A file can leave hundreds.
afterAll(async () => {
  for (const { database } of free.splice(0)) {
    await database.end();
  }
}, 120_000);

const prepare = async () => {
  const known = free.pop();

  if (known !== undefined) {
    await known.database.empty();

    return known;
  }

  const database = await createDatabase();
  const { forPong, forApp } = followPool(database.pool);
  const store = postgres({ pool: forPong });

  await store.migrate();

  return { store, database, app: forApp };
};

/** Stands in for the one of the core when its tests run on Postgres. Every instance is an empty database, and it is made when somebody needs it. */
export class MemoryDatabase {
  #preparing: Promise<Ready> | null = null;
  #ready: Ready | null = null;

  transaction = async <Value>(
    run: (transaction: StoreTransaction) => Promise<Value>,
  ) => {
    const { store } = await this.#getReady();

    return store["~pong"].transaction(run);
  };

  join = (client: PgClient) => {
    if (this.#ready === null) {
      throw new Error("Nobody opened a transaction of the app");
    }

    return this.#ready.store["~pong"].join(client);
  };

  /** A transaction of the app itself. */
  runAsApp = async (run: (client: PgClient) => Promise<void>) => {
    const { app } = await this.#getReady();

    await runInTransaction(app, run);
  };

  #getReady = async () => {
    if (this.#preparing === null) {
      this.#preparing = traffic.follow(prepare);

      const preparing = this.#preparing;

      onTestFinished(async () => {
        free.push(await preparing);
      });
    }

    this.#ready = await this.#preparing;

    return this.#ready;
  };
}
