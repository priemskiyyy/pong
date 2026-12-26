import { SqliteDatabase } from "src/sqlite/SqliteDatabase";

/** Stands in for the one of `memory()` when the laws run on SQLite. */
export class MemoryDatabase extends SqliteDatabase {}
