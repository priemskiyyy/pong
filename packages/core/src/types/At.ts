import type { Clock } from "@priemskiyyy/noon";

/**
 * When to send. A `Date` is the same moment for everybody. `next` is the next time that it is that late where the person is, which can be today. `on` is a certain day, at that time where the person is. For whom that is over, it goes out now, and `expires` counts from now.
 *
 * @example
 * ```ts
 * const morning: At = { next: "09:00" };
 * const appointment: At = { on: "2026-03-03", time: "09:00" };
 * ```
 */
export type At =
  | Date
  | { next: Clock; on?: never; time?: never }
  | { on: string; time: Clock; next?: never };
