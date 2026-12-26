import type { Effect } from "effect";
import type { PongFailure } from "src/effect/utils/PongFailure";
import type { Definition } from "src/types/internal/Definition";
import type { Prefer } from "src/types/internal/Prefer";

export type EffectPrefer<Described extends Definition> = {
  /** Switches channels of this notification on or off. For `news`, on is how somebody says yes. */
  prefer: (
    ...args: Parameters<Prefer<Described>["prefer"]>
  ) => Effect.Effect<void, PongFailure>;
};
