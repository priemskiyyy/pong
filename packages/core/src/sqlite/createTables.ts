import type { DatabaseSync } from "node:sqlite";
import { TABLES } from "src/sqlite/TABLES";

/** Every row as JSON, once as it is committed, with the writer 0, and once for each transaction that has changed it. Without a value, that transaction has deleted it. */
export const createTables = (database: DatabaseSync) => {
  for (const table of TABLES) {
    database.exec(
      `create table every_${table} (
        id text not null,
        writer int not null,
        place int not null,
        value text,
        primary key (id, writer)
      ) without rowid`,
    );
  }
};
