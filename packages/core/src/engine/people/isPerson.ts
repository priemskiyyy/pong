import { isRecord } from "src/engine/values/isRecord";
import type { PersonRecord } from "src/types/internal/PersonRecord";

/** Does it have what every person needs? */
export const isPerson = (value: unknown): value is PersonRecord =>
  isRecord(value) &&
  value.id !== undefined &&
  typeof value.locale === "string" &&
  typeof value.zone === "string" &&
  isRecord(value.addresses);
