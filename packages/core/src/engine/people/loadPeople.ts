import { isPerson } from "src/engine/people/isPerson";
import { readList } from "src/engine/values/readList";
import { readPersonKey } from "src/engine/values/readPersonKey";
import { toPersonKey } from "src/engine/values/toPersonKey";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { PersonRecord } from "src/types/internal/PersonRecord";

/** Reads people of one kind, by their keys. Who was not returned is not in the answer. */
export const loadPeople = async (
  { people, settle }: Pick<AppImplementation, "people" | "settle">,
  who: string,
  keys: string[],
) => {
  const read = people.get(who);

  if (read === undefined) {
    throw new Error(`This Pong has no people.${who}`);
  }

  const wanted = new Set(keys);

  const found = await readList(
    settle,
    `people.${who}`,
    read([...wanted].map((key) => readPersonKey(key).id)),
  );

  return new Map(
    found.flatMap((person): [string, PersonRecord][] => {
      if (!isPerson(person)) {
        throw new TypeError(
          `people.${who} has to return { id, locale, zone, addresses }`,
        );
      }

      const key = toPersonKey(who, person);

      if (!wanted.has(key)) {
        return [];
      }

      return [[key, person]];
    }),
  );
};
