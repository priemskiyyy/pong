import { isList } from "src/engine/values/isList";
import { isPlainObject } from "src/engine/values/isPlainObject";
import { isRecord } from "src/engine/values/isRecord";
import { toJson } from "src/engine/values/toJson";

/** The fields that a schema has taken, as they went in. `parsed` is what came out of it. `null` where nobody can tell, because something with parts went in and something else came out. */
export const pickTaken = (given: unknown, parsed: unknown): unknown => {
  if (given === undefined) {
    return undefined;
  }

  if (isList(given) && isList(parsed) && given.length === parsed.length) {
    return given.map((one, index) => pickTaken(one, parsed[index]));
  }

  if (isRecord(given) && isPlainObject(parsed)) {
    return Object.fromEntries(
      Object.keys(parsed).flatMap((key) => {
        if (!(key in given)) {
          return [];
        }

        return [[key, pickTaken(given[key], parsed[key])]];
      }),
    );
  }

  // A date is only a text there, but the row of a library is everything it knows.
  const json = toJson(given);

  if (typeof json === "object") {
    return null;
  }

  return json;
};
