import type { Plugin } from "src/types/Plugin";
import type { Unlock } from "src/types/Unlock";

/** What the plugins allow. One that is only known as a `Plugin` allows nothing, because nobody knows what it is. */
export type UnlockedBy<Used> =
  Used extends Plugin<string, infer Unlocks, never>
    ? [Unlock] extends [Unlocks]
      ? never
      : Unlocks
    : never;
