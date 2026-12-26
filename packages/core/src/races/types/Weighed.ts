import type { Action } from "src/races/types/Action";

/** Something that can happen next, and how often compared to everything else. */
export type Weighed = { weight: number; action: Action };
