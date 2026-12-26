import type { Answer } from "@priemskiyyy/pong";
import type { ErrorResponse } from "resend";
import { isAboutSender } from "src/sending/isAboutSender";
import { readAfter } from "src/sending/readAfter";
import { waitForSender } from "src/sending/waitForSender";

/** The SDK hands on what the body of the response said, so everything can be missing. */
type Failure = Partial<ErrorResponse>;

/** What the SDK says if the function that should bring the key failed. Nothing left then. What follows is the error of the app, and can hold anything. */
const NO_KEY = "Unable to get the API key";

/** A wrong key or a quota that is used up. It is not the fault of this email, so it waits instead of being lost. */
const isAboutAccount = ({ name, statusCode, message }: Failure) =>
  statusCode === 401 ||
  statusCode === 403 ||
  statusCode === 429 ||
  name?.endsWith("_api_key") === true ||
  message?.startsWith(NO_KEY) === true;

/** With 403, this name is about a domain that is not verified. */
const isWrongSender = ({ name, statusCode, message }: Failure) =>
  (statusCode === 403 && name === "validation_error") || isAboutSender(message);

/** 408 and 409: another request with the same key was there before, or still is. */
const isUnknown = ({ statusCode }: Failure) =>
  statusCode === undefined ||
  statusCode === null ||
  statusCode >= 500 ||
  statusCode === 408 ||
  statusCode === 409;

/** Too many requests in a second. That passes, and nobody has to do anything. */
const isTooFast = ({ name, statusCode }: Failure) =>
  statusCode === 429 && name?.endsWith("_quota_exceeded") !== true;

/** What somebody hears about it. The message of Resend can hold an address, and this one ends up in a log. */
const toError = ({ name, statusCode, message }: Failure) => {
  if (message?.startsWith(NO_KEY) === true) {
    return new Error(
      "Resend cannot be asked, because the function that brings the key failed",
    );
  }

  return new Error(`Resend: ${name}, status ${statusCode}`);
};

/** What an error of Resend says about an email, or an error if nobody knows whether it was sent. */
export const readError = (
  error: Failure,
  headers: { [name: string]: string } | null,
): Extract<Answer, { status: "busy" | "rejected" }> | Error => {
  if (isTooFast(error)) {
    return { status: "busy", after: readAfter(headers) };
  }

  if (isWrongSender(error)) {
    return waitForSender();
  }

  if (isAboutAccount(error)) {
    return {
      status: "busy",
      after: readAfter(headers),
      because: toError(error),
    };
  }

  if (isUnknown(error)) {
    return toError(error);
  }

  return { status: "rejected", reason: "refused" };
};
