import type { NeedsOf } from "src/effect/types/internal/NeedsOf";

/** Everything the notifications of all features need together. */
export type TreeNeeds<Features> = {
  [Feature in keyof Features]: NeedsOf<Features[Feature]>;
}[keyof Features];
