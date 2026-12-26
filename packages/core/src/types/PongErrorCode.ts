/**
 * What was misused. Everything that can happen on a normal day is an answer, not an error.
 *
 * @example
 * ```ts
 * const code: PongErrorCode = "INVALID_DATA";
 * ```
 */
export type PongErrorCode =
  | "INVALID_CONFIGURATION"
  | "INVALID_DATA"
  | "AUDIENCE_TOO_LARGE"
  | "STORE_UNAVAILABLE";
