import { encode } from "src/engine/values/encode";
import { toJson } from "src/engine/values/toJson";
import { toStableJson } from "src/engine/values/toStableJson";
import type { EncodedSchema } from "src/types/internal/EncodedSchema";

/** An id as the database would keep it, so that two of them can be compared: a `bigint` or a date is another one each time. `null` if it is none of these. */
export const writeId = (schema: EncodedSchema, id: unknown) => {
  const encoded = encode(schema, id);

  if (encoded.status === "invalid") {
    return null;
  }

  return toStableJson(toJson(encoded.value));
};
