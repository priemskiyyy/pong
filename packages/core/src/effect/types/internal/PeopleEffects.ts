import type { Effect } from "effect";
import type { Reachable } from "src/types/internal/Reachable";

/** `people`, with an Effect for each kind of person. */
export type PeopleEffects = {
  [recipient: string]: (
    ids: never[],
  ) => Effect.Effect<(Reachable & { addresses: object })[], unknown, unknown>;
};
