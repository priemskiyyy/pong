import type { Verdict } from "src/types/internal/Verdict";

/** Whoever could still go gets this verdict instead. */
export const replaceGo = (
  verdicts: Map<string, Verdict>,
  getInstead: (id: string) => Verdict,
): Map<string, Verdict> =>
  new Map(
    [...verdicts].map(([id, verdict]) => [
      id,
      verdict.status === "go" ? getInstead(id) : verdict,
    ]),
  );
