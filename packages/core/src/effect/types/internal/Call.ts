import type { Effect } from "effect";
import type { PongFailure } from "src/effect/utils/PongFailure";
import type { Engine } from "src/types/internal/Engine";

/** Does something with the engine of this app, where the caller is. */
export type Call<Services> = <Value>(
  use: (engine: Engine, signal: AbortSignal) => Promise<Value>,
) => Effect.Effect<Value, PongFailure, Services>;
