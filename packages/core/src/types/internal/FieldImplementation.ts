import type { EncodedSchema } from "src/types/internal/EncodedSchema";
import type { EntityImplementation } from "src/types/internal/EntityImplementation";

/** A field of `data` as the engine sees it. */
export type FieldImplementation =
  | ({ type: "entity" } & EntityImplementation)
  | { type: "secret"; schema: EncodedSchema }
  | { type: "open"; schema: EncodedSchema };
