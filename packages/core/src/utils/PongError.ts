import type { PongErrorOptions } from "src/types/PongErrorOptions";

/**
 * Thrown only for misuse, with a `code` to branch on. Everything that can happen on a normal day is an answer.
 *
 * @example
 * ```ts
 * if (error instanceof PongError && error.code === "INVALID_DATA") {
 *   return badRequest(error.message);
 * }
 * ```
 */
export class PongError extends Error {
  override name = "PongError";
  code;

  constructor({ code, message, ...options }: PongErrorOptions) {
    super(message, options);

    this.code = code;
  }
}
