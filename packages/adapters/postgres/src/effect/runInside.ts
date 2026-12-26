import type { Caller } from "@priemskiyyy/pong/effect";
import type { Context } from "effect";
import { Effect } from "effect";

/** Code with promises as an Effect. It gets its way back: what it runs is in the same transaction. If somebody interrupts it, so is what it runs, and nobody goes on before it has ended. */
export const runInside = <Value>(
  body: (caller: Caller) => Promise<Value>,
): Effect.Effect<Value, unknown> =>
  Effect.contextWith((services: Context.Context<never>) =>
    Effect.callback<Value, unknown>((resume) => {
      const controller = new AbortController();
      const run = Effect.runPromiseWith(services);

      const ended = body({
        run: (effect) => run(effect, { signal: controller.signal }),
        services,
      }).then(
        (value) => resume(Effect.succeed(value)),
        (error: unknown) => resume(Effect.fail(error)),
      );

      return Effect.promise(() => {
        controller.abort();

        return ended;
      });
    }),
  );
