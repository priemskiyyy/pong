import type { Parsed } from "src/types/internal/Parsed";
import type { StandardSchema } from "src/types/StandardSchema";

/** A schema that also says how the database keeps what the caller passes. An Effect Schema does. */
export type EncodedSchema = StandardSchema & {
  "~encode"?: (value: unknown) => Parsed;
};
