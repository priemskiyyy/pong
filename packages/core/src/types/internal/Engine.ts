import type { Reporter } from "src/engine/Reporter";
import type { Turns } from "src/engine/Turns";
import type { Cleaner } from "src/engine/working/Cleaner";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Environment } from "src/types/internal/Environment";
import type { OpenStore } from "src/types/internal/OpenStore";
import type { Witness } from "src/types/internal/Witness";

/** Everything that a function of the engine needs. */
export type Engine = {
  app: AppImplementation;
  store: OpenStore;
  environment: Environment;
  reporter: Reporter;
  turns: Turns;
  cleaner: Cleaner;
  witness: Witness | null;
};
