import { PongError } from "@priemskiyyy/pong";
import { PongFailure } from "@priemskiyyy/pong/effect";
import { Effect } from "effect";

/** What Pong knows about is a failure. Everything else is a bug of somebody, and so a defect. */
export const toFailure = (error: unknown) => {
  if (error instanceof PongError) {
    const { code, message, cause } = error;

    return Effect.fail(new PongFailure({ code, message, cause }));
  }

  return Effect.die(error);
};
