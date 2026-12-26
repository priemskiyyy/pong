import type { Action } from "src/races/types/Action";
import type { Weighed } from "src/races/types/Weighed";

/** Each of them is this likely. */
export const weigh = (weight: number, actions: Action[]): Weighed[] =>
  actions.map((action) => ({ weight, action }));
