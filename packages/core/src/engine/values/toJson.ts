import { isPlainObject } from "src/engine/values/isPlainObject";
import { isRecord } from "src/engine/values/isRecord";
import type { Json } from "src/types/internal/Json";

/** A date, or something of a library. */
const isConvertible = (value: unknown): value is { toJSON: () => unknown } =>
  isRecord(value) && typeof value.toJSON === "function";

/** The value as a database keeps it. Throws where `JSON.stringify` would quietly keep something else. */
export const toJson = (value: unknown): Json => {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "string" || typeof value === "boolean") {
    return value;
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(toJson);
  }

  if (isConvertible(value)) {
    return toJson(value.toJSON());
  }

  if (isPlainObject(value)) {
    return Object.fromEntries(
      Object.entries(value).flatMap(([key, inner]) => {
        if (inner === undefined) {
          return [];
        }

        return [[key, toJson(inner)]];
      }),
    );
  }

  throw new TypeError(
    `${Object.prototype.toString.call(value)} is not plain data`,
  );
};
