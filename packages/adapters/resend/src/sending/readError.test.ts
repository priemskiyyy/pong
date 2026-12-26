import type { ErrorResponse } from "resend";
import { readError } from "src/sending/readError";
import { expect, test } from "vitest";

const toError = (
  name: Exclude<ErrorResponse["name"], "resource_in_use">,
  statusCode: number | null,
): ErrorResponse => ({
  name,
  statusCode,
  message: "It is about ann@example.com",
});

const refused = { status: "rejected", reason: "refused" };

test.each([
  ["the key is missing", toError("missing_api_key", 401)],
  ["the key is wrong", toError("invalid_api_key", 403)],
  ["the key is wrong, by another name", toError("validation_error", 401)],
  ["the key may not send", toError("restricted_api_key", 400)],
  ["the quota of the month is used up", toError("monthly_quota_exceeded", 429)],
  ["the quota of the day is used up", toError("daily_quota_exceeded", 429)],
])("%s: the email waits, and somebody hears why", (_, error) => {
  expect(readError(error, null)).toEqual({
    status: "busy",
    because: new Error(`Resend: ${error.name}, status ${error.statusCode}`),
  });
});

test("the domain of the sender is not verified: the email waits, and somebody hears what to repair", () => {
  expect(readError(toError("validation_error", 403), null)).toEqual({
    status: "busy",
    because: new Error(
      "Resend refuses the sender. Is its domain verified, and is it an address?",
    ),
  });
});

test.each([
  ["too many requests", toError("rate_limit_exceeded", 429)],
  ["too many requests, says a proxy", toError("application_error", 429)],
])("%s: the email waits, and nobody has to do anything", (_, error) => {
  expect(readError(error, null)).toEqual({ status: "busy" });
});

test.each([
  ["the email is not valid", toError("validation_error", 422)],
  ["the email is too large", toError("application_error", 413)],
  ["the sender is not valid", toError("invalid_from_address", 422)],
])("%s: it will never go", (_, error) => {
  expect(readError(error, null)).toEqual(refused);
});

test.each([
  ["Resend is broken", toError("internal_server_error", 500)],
  ["nobody answers", toError("application_error", null)],
  ["the request took too long", toError("application_error", 408)],
  ["the first one still runs", toError("concurrent_idempotent_requests", 409)],
  [
    "the first one said something else",
    toError("invalid_idempotent_request", 409),
  ],
])("%s: nobody knows, and the reason holds no address", (_, error) => {
  expect(readError(error, null)).toEqual(
    new Error(`Resend: ${error.name}, status ${error.statusCode}`),
  );
});

test("Resend says how long it wants to be left alone", () => {
  const error = toError("rate_limit_exceeded", 429);

  expect(readError(error, { "retry-after": "7" })).toEqual({
    status: "busy",
    after: "7s",
  });

  expect(readError(error, { "retry-after": "tomorrow" })).toEqual({
    status: "busy",
  });
});
