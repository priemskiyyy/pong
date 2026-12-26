import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Engine } from "src/types/internal/Engine";
import type { Witness } from "src/types/internal/Witness";
import type { Worker } from "src/types/Worker";

/** What `development()` makes of an app: somebody stands in for every provider, and the clock can skip ahead. */
export type Rehearsal = {
  app: AppImplementation;
  now: () => number;
  witness: Witness;
  start: (engine: Engine) => ReturnType<Worker["start"]>;
};
