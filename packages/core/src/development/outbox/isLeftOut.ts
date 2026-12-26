import type { StoredOutcome } from "src/types/internal/StoredOutcome";

/** It was certainly in no letter: somebody stopped it before, or its words were never written. */
export const isLeftOut = (outcome: StoredOutcome) =>
  outcome.status === "dropped" ||
  outcome.status === "skipped" ||
  (outcome.status === "failed" &&
    (outcome.reason === "threw" || outcome.reason === "outdated"));
