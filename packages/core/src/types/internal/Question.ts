import type { Flat } from "src/types/internal/Flat";
import type { OpenData } from "src/types/internal/OpenData";

/** What `access` and `relevant` get. `now` is the clock that Pong uses, also in a test and in a plan. */
export type Question<Data, Person> = Flat<
  OpenData<Data> & { to: Person; now: Date }
>;
