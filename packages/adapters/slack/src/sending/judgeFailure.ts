import type { Answer } from "@priemskiyyy/pong";
import { isRecord } from "src/isRecord";
import { hasLeft } from "src/sending/hasLeft";
import { judgeAnswer } from "src/sending/judgeAnswer";

/** The SDK has no code for a 429 that does not say how long to wait. */
const NO_TIME = "Retry header did not contain";

/** What the SDK threw, or an error if nobody knows whether the message was posted. Its own words are left out, because they can hold the token, and these end up in a log. */
export const judgeFailure = (error: unknown): Answer | Error => {
  const { code, data, message, retryAfter, statusCode } = isRecord(error)
    ? error
    : {};

  if (isRecord(data) && typeof data.error === "string") {
    return judgeAnswer(data.error);
  }

  if (code === "slack_webapi_rate_limited_error") {
    return {
      status: "busy",
      after: typeof retryAfter === "number" ? `${retryAfter}s` : undefined,
    };
  }

  if (typeof message === "string" && message.startsWith(NO_TIME)) {
    return { status: "busy" };
  }

  if (!hasLeft(error)) {
    return {
      status: "busy",
      because: new Error(
        "Slack cannot be reached, or the token has characters that make no sense",
      ),
    };
  }

  if (typeof statusCode !== "number") {
    return new Error(
      "Slack: the connection broke, or the answer made no sense",
    );
  }

  const because = new Error(`Slack: status ${statusCode}`);

  // Slack answers 200 to all that it read, so this came from something in between, and before Slack took anything.
  if (statusCode < 500) {
    return { status: "busy", because };
  }

  return because;
};
