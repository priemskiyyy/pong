import type { Thing } from "src/effect/races/types/Thing";

export type Action =
  | { type: "round"; things: Thing[] }
  | { type: "pass"; milliseconds: number }
  /** Nobody interrupts anybody any more, and every provider answers. */
  | { type: "rest" };
