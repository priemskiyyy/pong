/** The word in front is for others than SMS, such as `whatsapp:`. */
const PATTERN = /^(?:[a-z]+:)?\+[1-9]\d{6,14}$/;

/** Twilio reads a number without its country as one of its own country, and then a stranger gets the message. */
export const isPhoneNumber = (value: unknown): value is string =>
  typeof value === "string" && PATTERN.test(value);
