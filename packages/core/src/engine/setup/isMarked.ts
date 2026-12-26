import { isRecord } from "src/engine/values/isRecord";
import type { Entity } from "src/types/Entity";
import type { Secret } from "src/types/Secret";

/** Something that `entity()` or `secret()` made, and not a schema. */
export const isMarked = (field: unknown): field is Entity | Secret =>
  isRecord(field) && "~pong" in field;
