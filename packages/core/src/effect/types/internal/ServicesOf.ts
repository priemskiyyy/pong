import type { Effect } from "effect";

/** What an answer needs, if it is an Effect. One function can answer with several, each with its own needs. */
export type ServicesOf<Answer> =
  Answer extends Effect.Effect<unknown, unknown, infer Services>
    ? Services
    : never;
