import type { Effect } from "effect";

/** The same people as the core knows them, so that both entries share one set of types. */
export type PromisedPeople<Recipients> = {
  [Recipient in keyof Recipients]: Recipients[Recipient] extends (
    ids: infer Ids,
  ) => Effect.Effect<infer People, unknown, unknown>
    ? (ids: Ids) => Promise<People>
    : never;
};
