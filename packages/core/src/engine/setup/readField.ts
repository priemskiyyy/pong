import { isMarked } from "src/engine/setup/isMarked";
import { readSchema } from "src/engine/setup/readSchema";
import type { Fields } from "src/types/Fields";
import type { FieldImplementation } from "src/types/internal/FieldImplementation";

export const readField = (
  name: string,
  field: Fields[string],
): FieldImplementation => {
  if (!isMarked(field)) {
    return { type: "open", schema: readSchema(name, field) };
  }

  const inside = field["~pong"];

  if (inside.type === "entity") {
    return { type: "entity", ...inside.implementation };
  }

  return { type: "secret", schema: readSchema(name, inside.schema) };
};
