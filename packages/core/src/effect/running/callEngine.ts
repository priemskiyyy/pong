import { Context, Effect } from "effect";
import { openEngine } from "src/effect/running/openEngine";
import { waitFor } from "src/effect/running/waitFor";
import type { Base } from "src/effect/types/internal/Base";
import type { Engine } from "src/types/internal/Engine";

/** One call, such as a send. It is in the transaction of whoever calls, and if they are interrupted, so is everything it asks. The plugins also know what `around` has, because whoever sends does not know what they need. */
export const callEngine = <Value>(
  base: Base,
  use: (engine: Engine, signal: AbortSignal) => Promise<Value>,
  around: Context.Context<never> = Context.empty(),
) =>
  Effect.flatMap(
    base.store.outside(Effect.context<never>()),
    (outside: Context.Context<never>) =>
      waitFor(async ({ services, signal }) => {
        const run = Effect.runPromiseWith(services);

        const engine = openEngine(
          base,
          { services, run: (effect) => run(effect, { signal }) },
          Effect.runPromiseWith(Context.merge(around, outside)),
        );

        return use(engine, signal);
      }),
  );
