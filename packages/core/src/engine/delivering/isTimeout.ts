import { isRecord } from "src/engine/values/isRecord";

export const isTimeout = (error: unknown) =>
  isRecord(error) &&
  (error.name === "TimeoutError" || error.name === "AbortError");
