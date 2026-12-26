import { Data } from "effect";
import type { Cause } from "effect";
import type { PongErrorCode } from "src/types/PongErrorCode";

type Reason = {
  code: PongErrorCode;
  message: string;
  cause?: unknown;
};

// Written out, because the type of `Data.TaggedError` itself has an `any` in it.
const Tagged: new (
  reason: Reason,
) => Cause.YieldableError & { _tag: "PongError" } & Reason =
  Data.TaggedError("PongError");

/**
 * What `PongError` is in an Effect: a failure with a tag and a `code`, for misuse and for a store that does not answer. Everything that can happen on a normal day is an answer.
 *
 * @example
 * ```ts
 * notify.chat.newMessage({ to, message, room }).pipe(
 *   Effect.catchTag("PongError", ({ code }) => Effect.logError(code)),
 * );
 * ```
 */
export class PongFailure extends Tagged {}
