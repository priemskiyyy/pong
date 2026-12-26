import { adoptSchema } from "src/effect/schemas/adoptSchema";
import { isMarked } from "src/engine/setup/isMarked";
import type { Fields } from "src/types/Fields";

/** A field of `data`, with a schema that the engine understands. */
export const adoptField = (name: string, field: unknown): Fields[string] => {
  if (!isMarked(field)) {
    return adoptSchema(name, field);
  }

  const inside = field["~pong"];

  if (inside.type === "entity") {
    return field;
  }

  return {
    "~pong": { type: "secret", schema: adoptSchema(name, inside.schema) },
  };
};
