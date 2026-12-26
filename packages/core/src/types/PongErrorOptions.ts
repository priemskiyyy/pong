import type { PongErrorCode } from "src/types/PongErrorCode";

/**
 * How a `PongError` is made. `message` says what is wrong and what is allowed.
 *
 * @example
 * ```ts
 * const options: PongErrorOptions = { code: "INVALID_DATA", message: "room is missing" };
 * ```
 */
export type PongErrorOptions = {
  code: PongErrorCode;
  message: string;
  cause?: unknown;
};
