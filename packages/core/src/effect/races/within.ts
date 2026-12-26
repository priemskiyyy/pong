import { Effect, Exit } from "effect";
import { Around } from "src/effect/races/Around";
import type { MemoryDatabase } from "src/store/MemoryDatabase";

/** What `sql.withTransaction` does: it commits what ends well, and nothing else. */
export const within = <Value, Failure, Services>(
  database: MemoryDatabase,
  effect: Effect.Effect<Value, Failure, Services>,
  tell: (state: "committed" | "rolled back") => void,
) =>
  Effect.acquireUseRelease(
    Effect.sync(database.open),
    (transaction) => Effect.provideService(effect, Around, transaction),
    (transaction, exit) =>
      Effect.andThen(
        Effect.yieldNow,
        Effect.sync(() => {
          if (Exit.isSuccess(exit)) {
            transaction.commit();
            tell("committed");

            return;
          }

          transaction.rollback();
          tell("rolled back");
        }),
      ),
  );
