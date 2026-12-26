import { parseRow } from "src/sqlite/parseRow";
import type { SqliteDatabase } from "src/sqlite/SqliteDatabase";
import { TABLES } from "src/sqlite/TABLES";
import { Session } from "src/store/Session";

type Values = { [name: string]: string | number | null };

/** Each table as this transaction sees it: what is committed, and on top of it what it has changed itself. */
const VIEWS = TABLES.map(
  (table) => `${table} as (
    select id, place, value from every_${table}
    where writer = $me and value is not null
    union all
    select id, place, value from every_${table} as committed
    where writer = 0 and not exists (
      select 1 from every_${table} as mine
      where mine.id = committed.id and mine.writer = $me
    )
  )`,
).join(", ");

/** What one transaction has changed and locked so far. */
export class SqliteSession {
  #prepare;
  #me;
  #locks;

  takePlace;

  constructor(database: SqliteDatabase, writer: number) {
    this.#prepare = database.prepare;
    this.#me = writer;
    this.#locks = new Session(database);
    this.takePlace = database.takePlace;
  }

  lock = (name: string) => this.#locks.lock(name);

  tryLock = (name: string) => this.#locks.tryLock(name);

  /** The rows that a question answers with, in its column `value`. */
  find = <Row>(question: string, values: Values = {}) => {
    this.#locks.check();

    return this.#prepare(`with ${VIEWS} ${question}`)
      .all({ ...values, me: this.#me })
      .map(({ value }) => parseRow<Row>(value));
  };

  write = (table: string, id: string, row: object) => {
    const [place = this.takePlace()] = this.find<number>(
      `select place as value from ${table} where id = $id`,
      { id },
    );

    this.#put(table, { id, place, value: JSON.stringify(row) });
  };

  remove = (table: string, id: string) => {
    this.#put(table, { id, place: 0, value: null });
  };

  commit = () => {
    this.#locks.check();
    this.#prepare("begin").run();

    for (const table of TABLES) {
      this.#prepare(
        `delete from every_${table} where writer = 0 and id in (
          select id from every_${table} where writer = $me
        )`,
      ).run({ me: this.#me });
      this.#prepare(
        `update every_${table} set writer = 0
        where writer = $me and value is not null`,
      ).run({ me: this.#me });
    }

    this.#prepare("commit").run();
    this.rollback();
  };

  /** Without a commit, everything is as it was before. */
  rollback = () => {
    for (const table of TABLES) {
      this.#prepare(`delete from every_${table} where writer = $me`).run({
        me: this.#me,
      });
    }

    this.#locks.end();
  };

  #put = (table: string, values: Values) => {
    this.#locks.check();
    this.#prepare(
      `insert or replace into every_${table} (id, writer, place, value)
      values ($id, $me, $place, $value)`,
    ).run({ ...values, me: this.#me });
  };
}
