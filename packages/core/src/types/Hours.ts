import type { Clock } from "src/types/Clock";

/**
 * A part of the day, over midnight if `until` is earlier than `from`.
 *
 * @example
 * ```ts
 * const night: Hours = { from: "22:00", until: "08:00" };
 * ```
 */
export type Hours = { from: Clock; until: Clock };
