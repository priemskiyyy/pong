import { isRecord } from "src/engine/values/isRecord";
import type { Values } from "src/types/internal/Values";

/** Neither a date, nor something of a library. */
export const isPlainObject = (value: unknown): value is Values => {
  if (!isRecord(value)) {
    return false;
  }

  const prototype: unknown = Object.getPrototypeOf(value);

  // Another realm, such as the one of `fetch` in a test with Jest, has an `Object.prototype` of its own.
  return prototype === null || Object.getPrototypeOf(prototype) === null;
};
