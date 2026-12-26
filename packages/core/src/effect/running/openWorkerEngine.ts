import type { Context } from "effect";
import { Effect } from "effect";
import { openEngine } from "src/effect/running/openEngine";
import type { Base } from "src/effect/types/internal/Base";

/** The engine of somebody who stays. Nobody interrupts what is on its way. */
export const openWorkerEngine = (
  base: Base,
  services: Context.Context<never>,
) => {
  const run = Effect.runPromiseWith(services);

  return openEngine(base, { services, run }, run);
};
