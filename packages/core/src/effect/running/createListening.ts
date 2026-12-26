import { Effect } from "effect";
import { isEffect } from "src/effect/running/isEffect";
import type { RunEffect } from "src/effect/types/RunEffect";
import { refuse } from "src/engine/setup/refuse";
import { isRecord } from "src/engine/values/isRecord";
import type { Settle } from "src/types/internal/Settle";

/** Runs what a plugin of this entry answered while it watched. Any other Effect would be lost without a word, because no type asked for its services. */
export const createListening =
  (run: RunEffect, patience: number): Settle =>
  async (answer) => {
    const given = await answer;

    if (isRecord(given) && isEffect(given["~told"])) {
      return run(Effect.timeout(given["~told"], patience));
    }

    if (isEffect(given)) {
      return refuse(
        "It answered with an Effect, and nobody runs that, because no type says what it needs. Take `plugin` of @priemskiyyy/pong/effect",
      );
    }

    return given;
  };
