import type { ServicesOf } from "src/effect/types/internal/ServicesOf";

/** What a function of the app needs, if it is there at all, and even if it asks somebody only now and then. */
export type AskedBy<Asking> = Asking extends (...args: never[]) => infer Answer
  ? ServicesOf<Answer>
  : never;
