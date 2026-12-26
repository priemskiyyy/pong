import { toPersonKey } from "src/engine/values/toPersonKey";

/** `people` of an app, read from a list that a test gave. */
export const findGiven =
  (who: string, given: object[]) => async (ids: unknown[]) => {
    const wanted = new Set(ids.map((id) => toPersonKey(who, { id })));

    return given.filter((person) => wanted.has(toPersonKey(who, person)));
  };
