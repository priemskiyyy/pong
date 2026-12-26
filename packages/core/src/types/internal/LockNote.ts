/** One difference between the lock file and the app of today. */
export type LockNote<Reason extends string> = {
  name: string;
  reason: Reason;
  /** What happens, and what to do about it. */
  why: string;
};
