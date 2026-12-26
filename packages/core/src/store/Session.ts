import type { MemoryDatabase } from "src/store/MemoryDatabase";
import { View } from "src/store/View";

/** What one transaction has changed and locked so far. */
export class Session {
  #database;
  #isOver = false;

  messages;
  emptied;
  deliveries;
  history;
  preferences;
  tokens;
  paces;
  batches;

  constructor(database: MemoryDatabase) {
    const { takePlace } = database;

    this.#database = database;
    this.messages = new View(database.messages, takePlace);
    this.emptied = new View(database.emptied, takePlace);
    this.deliveries = new View(database.deliveries, takePlace);
    this.history = new View(database.history, takePlace);
    this.preferences = new View(database.preferences, takePlace);
    this.tokens = new View(database.tokens, takePlace);
    this.paces = new View(database.paces, takePlace);
    this.batches = new View(database.batches, takePlace);
  }

  takePlace = () => this.#database.takePlace();

  belongsTo = (database: MemoryDatabase) => this.#database === database;

  check = () => {
    if (this.#isOver) {
      throw new Error("This transaction is over");
    }
  };

  /** Waits for whoever has it. */
  lock = async (name: string) => {
    this.check();
    await this.#database.locks.take(this, name);
    this.check();
  };

  tryLock = (name: string) => {
    this.check();

    return this.#database.locks.tryTake(this, name);
  };

  commit = () => {
    this.check();
    this.messages.commit();
    this.emptied.commit();
    this.deliveries.commit();
    this.history.commit();
    this.preferences.commit();
    this.tokens.commit();
    this.paces.commit();
    this.batches.commit();
    this.end();
  };

  /** Without a commit, everything is as it was before. */
  end = () => {
    this.#isOver = true;
    this.#database.locks.release(this);
  };
}
