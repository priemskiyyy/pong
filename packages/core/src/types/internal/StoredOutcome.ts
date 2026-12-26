import type { Outcome } from "src/types/Outcome";

/** An outcome as a database keeps it, with a time as milliseconds. */
export type StoredOutcome =
  | { status: "pending"; until: number }
  | Exclude<Outcome<string>, { status: "pending" }>;
