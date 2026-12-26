import type { Needs } from "src/effect/types/internal/Needs";
import type { Notification } from "src/types/Notification";

/** What `pong.Service()` takes: features, and in each the notifications by name, as `serve()` of the core. */
export type EffectTree = {
  [feature: string]:
    (Notification & Needs) | { [name: string]: Notification & Needs };
};
