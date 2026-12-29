import type { Denial } from "src/types/internal/Denial";

/** What `access` answers: yes or no, or a decision of `@priemskiyyy/grant`, by its shape. */
export type Permission =
  | boolean
  | { status: "yes" }
  | Denial
  | { status: "unknown"; because: "rights" }
  | { status: "unknown"; because: "fields"; fields: string[] };
