import type { Doubt } from "src/types/internal/Doubt";
import type { Result } from "src/types/internal/Result";

/** What is left to say about one of a batch that is never asked again. "Busy" says nothing about an earlier request. */
export const toFinalDoubt = (result: Result, doubt: Doubt | null): Result => {
  if (result.status === "busy" && doubt !== null) {
    return { status: "doubt", reason: doubt };
  }

  return result;
};
