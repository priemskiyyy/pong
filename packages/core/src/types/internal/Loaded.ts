import type { Values } from "src/types/internal/Values";

/** The data of a message, read with the schemas of today. */
export type Loaded =
  | { status: "loaded"; data: Values }
  | { status: "gone" }
  | { status: "outdated"; error: unknown };
