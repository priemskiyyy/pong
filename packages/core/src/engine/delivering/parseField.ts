import { getId } from "src/engine/values/getId";
import { validate } from "src/engine/values/validate";
import type { FieldImplementation } from "src/types/internal/FieldImplementation";

type OpenField = Exclude<FieldImplementation, { type: "secret" }>;

/** One field as it was stored, read with the schema of today. Of an entity, that is its id. */
export const parseField = async (field: OpenField, stored: unknown) => {
  if (field.type === "entity") {
    return validate(field.id, getId(stored));
  }

  return validate(field.schema, stored);
};
