import type { Path } from "src/examples/types/Path";
import type { Json } from "src/types/internal/Json";

type Place = { path: Path; value: Json };

/** Every value inside of some data, also what holds others. */
export const listPlaces = (value: Json, path: Path = []): Place[] => {
  if (value === null || typeof value !== "object") {
    return [];
  }

  return Object.entries(value).flatMap(([key, inner]) => {
    const place = { path: [...path, key], value: inner };

    return [place, ...listPlaces(inner, place.path)];
  });
};
