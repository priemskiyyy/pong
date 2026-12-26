import type { EffectStore } from "src/effect/types/EffectStore";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Rehearsal } from "src/types/internal/Rehearsal";
import type { Watching } from "src/types/internal/Watching";

/** What all calls and the worker share, as long as they have the same store. */
export type Base = {
  app: AppImplementation;
  rehearsal: Rehearsal | null;
  watching: Watching;
  store: EffectStore;
};
