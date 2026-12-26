import type { Needs } from "src/effect/types/internal/Needs";

/** The services of every value of an object, as one union. */
export type NeedsOf<Values> = {
  [Name in keyof Values]: Values[Name] extends Needs<infer Services>
    ? Services
    : never;
}[keyof Values];
