import { SqliteDatabase } from "src/sqlite/SqliteDatabase";
import { runInDatabase } from "src/testing/runInDatabase";
import { testStore } from "src/testing/testStore";
import { describe, test } from "vitest";

describe("the store contract", () => {
  testStore({
    test,
    create: async () => {
      const database = new SqliteDatabase();

      return {
        store: {
          "~pong": {
            type: "store",
            transaction: database.transaction,
            join: database.join,
            history: null,
          },
        },
        transaction: (run) => runInDatabase(database, run),
        dispose: async () => database.close(),
      };
    },
  });
});
