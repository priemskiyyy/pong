import { Effect } from "effect";
import { PongFailure } from "src/effect/utils/PongFailure";
import { PongError } from "src/utils/PongError";

/** Misuse and a store that is away are failures. Everything else is a bug of somebody, and so a defect. */
export const toFailure = (
  error: unknown,
): Effect.Effect<never, PongFailure> => {
  if (error instanceof PongError) {
    const { code, message, cause } = error;

    return Effect.fail(new PongFailure({ code, message, cause }));
  }

  return Effect.die(error);
};
