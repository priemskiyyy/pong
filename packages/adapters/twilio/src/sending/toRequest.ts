import type { SmsMessage } from "src/types/internal/SmsMessage";
import type { TwilioOptions } from "src/types/TwilioOptions";

/** Twilio keeps a message that it cannot hand on for up to ten hours. */
const LONGEST = 36_000;

/** So many seconds may a message wait at Twilio. A code that comes after it is over helps nobody. */
const toSeconds = (expires: Date, now: number) => {
  const left = Math.floor((expires.getTime() - now) / 1000);

  return Math.min(LONGEST, Math.max(1, left));
};

const toText = ({ content: { text }, unsubscribe }: SmsMessage) => {
  if (unsubscribe === null) {
    return text;
  }

  // Nobody can answer "STOP" to a name.
  return `${text}\nUnsubscribe: ${unsubscribe}`;
};

/** What Twilio gets. */
export const toRequest = (
  message: SmsMessage,
  { from, statusCallback }: Pick<TwilioOptions, "from" | "statusCallback">,
  now: number,
) => ({
  to: message.address,
  body: toText(message),
  validityPeriod: toSeconds(message.expires, now),
  ...(typeof from === "string" ? { from } : from),
  ...(statusCallback !== undefined && { statusCallback }),
});
