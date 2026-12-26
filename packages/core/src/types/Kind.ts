/**
 * How much a notification may ask of a person. `urgent` goes first and cannot be switched off, `activity` waits for the morning, and `news` goes only to people who said yes.
 *
 * @example
 * ```ts
 * const kind: Kind = "activity";
 * ```
 */
export type Kind = "urgent" | "activity" | "news";
