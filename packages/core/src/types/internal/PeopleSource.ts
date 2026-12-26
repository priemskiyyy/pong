import type { Reachable } from "src/types/internal/Reachable";

/** `people`: for each kind of person, a function that reads them by their ids. */
export type PeopleSource = {
  [recipient: string]: (
    ids: never[],
  ) => Promise<(Reachable & { addresses: object })[]>;
};
