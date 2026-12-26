import type { Plugin } from "src/types/Plugin";
import type { Unlock } from "src/types/Unlock";

/** Whoever it was made for. */
export type AnyPlugin = Plugin<string, Unlock, never>;
