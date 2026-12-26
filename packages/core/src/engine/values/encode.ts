import type { EncodedSchema } from "src/types/internal/EncodedSchema";
import type { Parsed } from "src/types/internal/Parsed";

/** What the database keeps of a value. With most schemas, that is what the caller passed. */
export const encode = (
  { "~encode": change }: EncodedSchema,
  value: unknown,
): Parsed => {
  if (change === undefined) {
    return { status: "valid", value };
  }

  return change(value);
};
