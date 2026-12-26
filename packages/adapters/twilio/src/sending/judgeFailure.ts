import type { Answer } from "@priemskiyyy/pong";
import { isRecord } from "src/isRecord";
import { hasLeft } from "src/sending/hasLeft";
import { STOPPED } from "src/STOPPED";

/** This is no number, or no phone that can get an SMS. Twilio has more words for a number that did not work today, and they say nothing about tomorrow. */
const GONE = new Set<unknown>([21211, 21614]);

/** Something about the sender or the account. It is not the fault of this message, so it waits instead of being lost. */
const ACCOUNT = new Set<unknown>([
  21212, 21603, 21606, 21608, 21659, 21660, 21701, 21704,
]);

/** The sender has too much to do. */
const LATER = new Set<unknown>([20429, 21611]);

/** The token, the rights, or the account in the address. */
const LOCKED = new Set([401, 403, 404]);

/** What the SDK threw, or an error if nobody knows whether Twilio took the message. Its own words are left out, because they can hold the number of the person, and these end up in a log. */
export const judgeFailure = (
  error: unknown,
): Exclude<Answer, { status: "submitted" }> | Error => {
  const { status, code } = isRecord(error) ? error : {};

  if (typeof status !== "number") {
    if (hasLeft(error)) {
      return new Error(
        "Twilio: the connection broke, or the answer made no sense",
      );
    }

    return {
      status: "busy",
      because: new Error("Twilio cannot be reached"),
    };
  }

  const because = new Error(
    `Twilio: ${typeof code === "number" ? code : "no code"}, status ${status}`,
  );

  if (status === 429 || LATER.has(code)) {
    return { status: "busy" };
  }

  if (LOCKED.has(status) || ACCOUNT.has(code)) {
    return { status: "busy", because };
  }

  // Twilio gives a code to everything that it refuses. So this is a proxy, and Twilio never saw the message.
  if (typeof code !== "number" && status < 500) {
    return { status: "busy", because };
  }

  if (GONE.has(code)) {
    return { status: "rejected", reason: "address-gone" };
  }

  if (code === STOPPED) {
    return { status: "rejected", reason: "unwanted" };
  }

  if (status >= 400 && status < 500) {
    return { status: "rejected", reason: "refused" };
  }

  return because;
};
