import { Effect, Fiber } from "effect";

/** Interrupts it after so many turns of another fiber, wherever it is by then. */
export const cutAfter = <Value, Failure>(
  effect: Effect.Effect<Value, Failure>,
  turns: number | null,
) => {
  if (turns === null) {
    return effect;
  }

  return Effect.gen(function* () {
    const fiber = yield* Effect.forkDetach(effect);

    yield* Effect.repeat(Effect.yieldNow, { times: turns });
    yield* Fiber.interrupt(fiber);

    return yield* Fiber.join(fiber);
  });
};
