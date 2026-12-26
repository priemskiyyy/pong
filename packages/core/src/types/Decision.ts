/**
 * What a plugin says before a channel. Any `drop` wins, and otherwise the latest `wait`.
 *
 * @example
 * ```ts
 * const decision: Decision = { status: "wait", until: morning };
 * ```
 */
export type Decision =
  { status: "go" } | { status: "wait"; until: Date } | { status: "drop" };
