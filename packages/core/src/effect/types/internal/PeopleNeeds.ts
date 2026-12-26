import type { Effect } from "effect";
import type { GoneNeeds } from "src/effect/types/internal/GoneNeeds";

/** Everything that reading the people needs, and telling them which address is dead. */
export type PeopleNeeds<Recipients> = {
  [Recipient in keyof Recipients]: Recipients[Recipient] extends (
    ...args: never[]
  ) => Effect.Effect<(infer Person)[], unknown, infer Services>
    ? Services | GoneNeeds<Person>
    : never;
}[keyof Recipients];
