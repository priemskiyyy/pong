import type { JsonObject } from "src/types/internal/JsonObject";

/** Which messages somebody means: by name, by person or `null` for everybody, and by data. */
export type Which = {
  names: string[];
  person: string | null;
  data: JsonObject;
};
