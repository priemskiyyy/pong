import { SqliteDatabase } from "src/sqlite/SqliteDatabase";
import { MemoryDatabase } from "src/store/MemoryDatabase";

/** The model runs on both, `PONG_STORE=sqlite` says which. What only one of them gets wrong is a mistake of that store, and not of the engine. */
export const createDatabase = () => {
  if (process.env.PONG_STORE === "sqlite") {
    return new SqliteDatabase();
  }

  return new MemoryDatabase();
};
