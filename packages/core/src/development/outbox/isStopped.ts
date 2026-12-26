import type { StoredOutcome } from "src/types/internal/StoredOutcome";

/** It ended, and nobody can say that a provider took it. */
export const isStopped = ({ status }: StoredOutcome) =>
  status !== "pending" && status !== "submitted" && status !== "delivered";
