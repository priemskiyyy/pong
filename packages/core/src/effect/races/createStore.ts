import { Context, Effect } from "effect";
import { Around } from "src/effect/races/Around";
import type { EffectStore } from "src/effect/types/EffectStore";
import { ServerDatabase } from "src/races/app/ServerDatabase";
import type { MemoryDatabase } from "src/store/MemoryDatabase";

/** Every statement is an Effect of whoever calls, as with a real SqlClient. So before each of them another fiber can come first, or somebody interrupts it. */
export const createStore = (database: MemoryDatabase): EffectStore => ({
  open: ({ run, services }) => {
    const around = Context.get(services, Around);

    const server = new ServerDatabase(database, () => run(Effect.yieldNow));

    return {
      "~pong": {
        type: "store",
        history: null,
        join: server.join,
        transaction: async (use) => {
          if (around === null) {
            return server.transaction(use);
          }

          return use(server.join(around));
        },
      },
    };
  },
  outside: Effect.provideService(Around, null),
});
