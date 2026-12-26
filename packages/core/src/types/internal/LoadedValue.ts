import type { Entity } from "src/types/Entity";
import type { OutputOf } from "src/types/internal/OutputOf";
import type { Secret } from "src/types/Secret";

export type LoadedValue<Field> =
  Field extends Entity<unknown, infer Value>
    ? Value
    : Field extends Secret<infer Schema>
      ? OutputOf<Schema>
      : OutputOf<Field>;
