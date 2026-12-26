import { cleanUp } from "src/sqlite/cleanUp";
import { createBatches } from "src/sqlite/createBatches";
import { createDeliveries } from "src/sqlite/createDeliveries";
import { createHistory } from "src/sqlite/createHistory";
import { createMessages } from "src/sqlite/createMessages";
import { createPace } from "src/sqlite/createPace";
import { createPreferences } from "src/sqlite/createPreferences";
import { createTokens } from "src/sqlite/createTokens";
import { forgetPerson } from "src/sqlite/forgetPerson";
import type { SqliteDatabase } from "src/sqlite/SqliteDatabase";
import { SqliteSession } from "src/sqlite/SqliteSession";
import { MemoryTransaction } from "src/store/MemoryTransaction";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** Stands wherever a transaction of `memory()` does. */
export class SqliteTransaction extends MemoryTransaction {
  #session;

  constructor(database: SqliteDatabase, writer: number) {
    super(database);

    const session = new SqliteSession(database, writer);

    this.#session = session;
    this.messages = createMessages(session);
    this.deliveries = createDeliveries(session);
    this.history = createHistory(session);
    this.preferences = createPreferences(session);
    this.tokens = createTokens(session);
    this.pace = createPace(session);
    this.batches = createBatches(session);
  }

  override lock = (name: string) => this.#session.lock(`name ${name}`);
  override forget = (person: string) => forgetPerson(this.#session, person);
  override cleanUp = (which: Parameters<StoreTransaction["cleanUp"]>[0]) =>
    cleanUp(this.#session, which);
  override commit = () => this.#session.commit();
  override rollback = () => this.#session.rollback();
}
