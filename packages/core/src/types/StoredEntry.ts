import type { StoredOutcome } from "src/types/internal/StoredOutcome";

/**
 * One line of the history: what became of a message on a channel, and when.
 *
 * @example
 * ```ts
 * const isWaiting = ({ outcome }: StoredEntry) => outcome.status === "pending";
 * ```
 */
export type StoredEntry = {
  message: string;
  channel: string;
  at: number;
  outcome: StoredOutcome;
};
