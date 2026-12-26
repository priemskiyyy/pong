import type { StoredOutcome } from "src/types/internal/StoredOutcome";

/** An outcome after which nothing happens any more, unless a provider or a person says so. */
export type EndedOutcome = Exclude<StoredOutcome, { status: "pending" }>;
