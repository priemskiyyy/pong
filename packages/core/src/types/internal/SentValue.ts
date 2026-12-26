import type { Entity } from "src/types/Entity";
import type { GivenOf } from "src/types/internal/GivenOf";
import type { Secret } from "src/types/Secret";

/** What the caller passes for one field: the id of an entity, and the input of a schema. */
export type SentValue<Field> =
  Field extends Entity<infer Id>
    ? { id: Id }
    : Field extends Secret<infer Schema>
      ? GivenOf<Schema>
      : GivenOf<Field>;
