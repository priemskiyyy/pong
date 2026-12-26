import type { LockNote } from "src/types/internal/LockNote";
import type { Lock } from "src/types/Lock";

/**
 * What a deploy would do to messages that wait. If all three lists are empty, the lock file is up to date.
 *
 * @example
 * ```ts
 * const reasons = checked.breaks.map(({ name, reason }) => `${name}: ${reason}`);
 * ```
 */
export type CheckedLock = {
  /** What waits for one of these is lost. */
  breaks: LockNote<"gone" | "outdated" | "other-people">[];
  /** Some of what waits is lost, or goes by other rules. */
  warnings: LockNote<"channel-gone" | "other-kind">[];
  /** Nothing breaks, but the lock file has to know it before the next deploy. */
  news: LockNote<"new" | "new-channel" | "new-data" | "renamed">[];
  /** The next lock file, if you say yes to all of it. */
  lock: Lock;
};
