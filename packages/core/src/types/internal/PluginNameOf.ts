import type { Plugin } from "src/types/Plugin";
import type { Unlock } from "src/types/Unlock";

export type PluginNameOf<Used> =
  Used extends Plugin<infer Name, Unlock, never> ? Name : never;
