import { Clock, Context, Effect } from "effect";
import { createListening } from "src/effect/running/createListening";
import { isEffect } from "src/effect/running/isEffect";
import { openStore } from "src/effect/running/openStore";
import type { Caller } from "src/effect/types/Caller";
import type { Base } from "src/effect/types/internal/Base";
import type { RunEffect } from "src/effect/types/RunEffect";
import { createEngine } from "src/engine/createEngine";
import { createEnvironment } from "src/engine/createEnvironment";
import { Reporter } from "src/engine/Reporter";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Engine } from "src/types/internal/Engine";

/** The engine for one call or one worker, with the clock, the services and the transaction of whoever is there. What a plugin does with an event is run by `listener`, who has no transaction and is not interrupted with them. */
export const openEngine = (
  { app, rehearsal, watching, store }: Base,
  caller: Caller,
  listener: RunEffect,
): Engine => {
  const clock = Context.get(caller.services, Clock.Clock);

  const now = rehearsal?.now ?? (() => clock.currentTimeMillisUnsafe());

  const environment = createEnvironment(now);

  const settled: AppImplementation = {
    ...(rehearsal?.app ?? app),
    settle: (answer) => {
      if (isEffect(answer)) {
        // It is interrupted when the engine gives up on it, or it would keep its connection.
        return caller.run(Effect.timeout(answer, environment.patience));
      }

      return answer;
    },
    listen: createListening(listener, environment.patience),
  };

  return createEngine({
    app: settled,
    store: openStore(store, caller),
    environment,
    witness: rehearsal?.witness ?? null,
    reporter: new Reporter({ app: settled, environment }, watching),
  });
};
