import type { Caller } from "src/effect/types/Caller";
import type { EffectStore } from "src/effect/types/EffectStore";
import { refuse } from "src/engine/setup/refuse";
import type { OpenStore } from "src/types/internal/OpenStore";

/** The store as the engine knows it. Whoever runs it is in their transaction already. */
export const openStore = (store: EffectStore, caller: Caller): OpenStore => ({
  ...store.open(caller)["~pong"],
  join: () => refuse("In Effect, nobody passes a transaction"),
});
