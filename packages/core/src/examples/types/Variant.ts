import type { Change } from "src/examples/types/Change";

/** A change that says something new, and which of the examples it is one of. */
export type Variant = Change & { index: number };
