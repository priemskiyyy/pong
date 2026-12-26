import { waitUntil } from "src/engine/delivering/waitUntil";
import { getOutcomes } from "src/engine/getOutcomes";
import { hasFailed } from "src/engine/hasFailed";
import { MINUTE } from "src/engine/time/MINUTE";
import type { Member } from "src/types/internal/Member";
import type { Verdict } from "src/types/internal/Verdict";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoredEntry } from "src/types/StoredEntry";

/** Is it too late for this message, or does it wait for another channel? */
export const judgeTiming = (
  { unless }: StoredDelivery,
  { id, expires }: Member,
  { history, now }: { history: StoredEntry[]; now: number },
): Verdict => {
  if (now >= expires) {
    return { status: "end", outcome: { status: "dropped", by: "expired" } };
  }

  if (unless === null) {
    return { status: "go" };
  }

  const other = getOutcomes(history, id).get(unless);

  if (other === undefined || hasFailed(other)) {
    return { status: "go" };
  }

  // Whoever ends the other channel wakes this one. The minute is only for safety.
  if (other.status === "pending") {
    return waitUntil(Math.max(other.until, now + MINUTE), {
      waits: { for: "channel" },
    });
  }

  return {
    status: "end",
    outcome: { status: "skipped", reason: "not-needed" },
  };
};
