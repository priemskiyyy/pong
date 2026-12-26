import type { Context } from "effect";
import { Effect } from "effect";
import { toFailure } from "src/effect/running/toFailure";
import type { PongFailure } from "src/effect/utils/PongFailure";

/** A call of the engine as an Effect. If somebody interrupts it, the signal says so, and nobody goes on before the call has ended. */
export const waitFor = <Value>(
  begin: (options: {
    services: Context.Context<never>;
    signal: AbortSignal;
  }) => Promise<Value>,
): Effect.Effect<Value, PongFailure> =>
  Effect.contextWith((services: Context.Context<never>) =>
    Effect.callback<Value, PongFailure>((resume) => {
      const controller = new AbortController();

      const ended = begin({ services, signal: controller.signal }).then(
        (value) => resume(Effect.succeed(value)),
        (error: unknown) => resume(toFailure(error)),
      );

      return Effect.promise(() => {
        controller.abort();

        return ended;
      });
    }),
  );
