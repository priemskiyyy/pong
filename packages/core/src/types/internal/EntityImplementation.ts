import type { EncodedSchema } from "src/types/internal/EncodedSchema";

export type EntityImplementation = {
  id: EncodedSchema;
  load: (ids: unknown[]) => unknown;
};
