import type { JsonObject } from "src/types/internal/JsonObject";

/** The data of an example as it is stored. Of a secret, only its name. */
export type LockedExample = { data: JsonObject; secrets: string[] };
