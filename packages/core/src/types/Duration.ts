/**
 * How long, as a number and a unit: seconds, minutes, hours or days.
 *
 * @example
 * ```ts
 * const window: Duration = "2m";
 * ```
 */
export type Duration = `${number}${"s" | "m" | "h" | "d"}`;
