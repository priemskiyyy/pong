import type { Tracing } from "src/types/internal/Tracing";
import type { Unlocked } from "src/types/internal/Unlocked";
import type { Moment } from "src/types/Moment";
import type { PongEvent } from "src/types/PongEvent";

/** A plugin as the engine sees it. `before` and `after` are all that a plugin of a user has, too. */
export type PluginImplementation = {
  before: ((moment: Moment) => unknown) | null;
  after: ((event: PongEvent) => unknown) | null;
  unlocks: Unlocked | null;
  /** How far back it counts, in milliseconds. `null` if it does not, or if only its author knows. */
  counts: number | null;
  tracing: Tracing | null;
};
