import type { AskedBy } from "src/effect/types/internal/AskedBy";

/** What the `gone` of a person needs, if it is an Effect. */
export type GoneNeeds<Person> = Person extends { gone?: infer Gone }
  ? AskedBy<Gone>
  : never;
