import type { Needs } from "src/effect/types/internal/Needs";

/** What the plugins of an app need together. Those of the core need nobody. */
export type PluginNeeds<Used> =
  Used extends Needs<infer Services> ? Services : never;
