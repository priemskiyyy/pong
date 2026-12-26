import type { Notebook } from "src/development/Notebook";
import type { RehearsalLoop } from "src/development/RehearsalLoop";
import type { StandIn } from "src/engine/planning/StandIn";
import type { Engine } from "src/types/internal/Engine";

/** Everything that the page shows and moves. */
export type Stage = {
  engine: Engine;
  notebook: Notebook;
  loop: RehearsalLoop;
  /** By the name of their channel. */
  standIns: Map<string, StandIn>;
};
