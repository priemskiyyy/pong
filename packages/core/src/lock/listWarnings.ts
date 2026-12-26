import type { CheckedLock } from "src/types/CheckedLock";
import type { Comparison } from "src/types/internal/Comparison";

/** What still goes, but not everywhere, or not by the same rules. */
export const listWarnings = ({
  name,
  before,
  today,
}: Comparison): CheckedLock["warnings"] => {
  const warnings: CheckedLock["warnings"] = [];

  for (const channel of new Set(before.flatMap(({ channels }) => channels))) {
    if (!today.channels.includes(channel)) {
      warnings.push({
        name,
        reason: "channel-gone",
        why: `It does not go by ${channel} any more, so what waits for ${channel} is lost`,
      });
    }
  }

  for (const kind of new Set(before.map(({ kind }) => kind))) {
    if (kind !== today.kind) {
      warnings.push({
        name,
        reason: "other-kind",
        why: `It was "${kind}" and is "${today.kind}" now, and what waits goes by the new rules`,
      });
    }
  }

  return warnings;
};
