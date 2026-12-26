import { hasLeft } from "src/hasLeft";
import { isRecord } from "src/isRecord";

/** What the SDK throws, without its message, because that can name the token of a phone and this one ends up in a log. */
export const readFailure = (error: unknown) => {
  const { statusCode, code, details, cause } = isRecord(error) ? error : {};

  return {
    /** `null` if there was no answer, or one that makes no sense. */
    status: typeof statusCode === "number" ? statusCode : null,
    code: typeof code === "string" ? code : null,
    details: isRecord(details) ? details : {},
    /** `false` only if it is certain that Expo has nothing. */
    hasLeft: hasLeft(error),
    /** Why there was no connection. */
    reason:
      isRecord(cause) && typeof cause.code === "string" ? cause.code : null,
  };
};
