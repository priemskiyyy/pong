import type { Path } from "src/examples/types/Path";
import type { Json } from "src/types/internal/Json";
import type { JsonObject } from "src/types/internal/JsonObject";

/** The same data with another value in one place, or without that place. A list closes the gap. */
export const replaceAt = (
  data: JsonObject,
  path: Path,
  next: Json | undefined,
): JsonObject => {
  const [key, ...rest] = path;

  if (key === undefined) {
    return data;
  }

  const replaceIn = (inner: Json): Json | undefined => {
    if (rest.length === 0) {
      return next;
    }

    if (Array.isArray(inner)) {
      const places = Object.fromEntries(inner.entries());

      return Object.values(replaceAt(places, rest, next));
    }

    if (inner === null || typeof inner !== "object") {
      return inner;
    }

    return replaceAt(inner, rest, next);
  };

  return Object.fromEntries(
    Object.entries(data).flatMap(([name, inner]) => {
      const replaced = name === key ? replaceIn(inner) : inner;

      if (replaced === undefined) {
        return [];
      }

      return [[name, replaced]];
    }),
  );
};
