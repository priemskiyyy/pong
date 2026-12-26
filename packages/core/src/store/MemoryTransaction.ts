import { cleanUp } from "src/store/cleanUp";
import { createBatches } from "src/store/createBatches";
import { createDeliveries } from "src/store/createDeliveries";
import { createHistory } from "src/store/createHistory";
import { createMessages } from "src/store/createMessages";
import { createPace } from "src/store/createPace";
import { createPreferences } from "src/store/createPreferences";
import { createTokens } from "src/store/createTokens";
import { forgetPerson } from "src/store/forgetPerson";
import type { MemoryDatabase } from "src/store/MemoryDatabase";
import { Session } from "src/store/Session";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** What `tx` is in a test, and what the engine works with. */
export class MemoryTransaction {
  #session;

  memory: true = true;
  messages;
  deliveries;
  history;
  preferences;
  tokens;
  pace;
  batches;

  constructor(database: MemoryDatabase) {
    const session = new Session(database);

    this.#session = session;
    this.messages = createMessages(session);
    this.deliveries = createDeliveries(session);
    this.history = createHistory(session);
    this.preferences = createPreferences(session);
    this.tokens = createTokens(session);
    this.pace = createPace(session);
    this.batches = createBatches(session);
  }

  lock = (name: string) => this.#session.lock(`name ${name}`);
  forget = (person: string) => forgetPerson(this.#session, person);
  cleanUp = (which: Parameters<StoreTransaction["cleanUp"]>[0]) =>
    cleanUp(this.#session, which);
  belongsTo = (database: MemoryDatabase) => this.#session.belongsTo(database);
  commit = () => this.#session.commit();
  rollback = () => this.#session.end();
}
