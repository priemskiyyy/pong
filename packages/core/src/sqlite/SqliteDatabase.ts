import { DatabaseSync } from "node:sqlite";
import type { StatementSync } from "node:sqlite";
import { createTables } from "src/sqlite/createTables";
import { SqliteTransaction } from "src/sqlite/SqliteTransaction";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import type { MemoryTransaction } from "src/store/MemoryTransaction";

/** A second store for the tests, and never published. Every question is asked in SQL, so it shares no answer with `memory()`. SQLite has one writer at a time, so who waits for whom is decided as it is there. */
export class SqliteDatabase extends MemoryDatabase {
  #writers = 0;

  #statements = new Map<string, StatementSync>();
  #sqlite = new DatabaseSync(":memory:");

  constructor() {
    super();
    createTables(this.#sqlite);
  }

  /** Each text is read only once. */
  prepare = (text: string) => {
    const statement = this.#statements.get(text) ?? this.#sqlite.prepare(text);

    this.#statements.set(text, statement);

    return statement;
  };

  close = () => this.#sqlite.close();

  override open = (): MemoryTransaction => {
    this.#writers += 1;

    return new SqliteTransaction(this, this.#writers);
  };
}
