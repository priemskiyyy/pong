/**
 * How many a provider takes in a second or a minute.
 *
 * @example
 * ```ts
 * const slack: Rate = "1/s";
 * ```
 */
export type Rate = `${number}/${"s" | "min"}`;
