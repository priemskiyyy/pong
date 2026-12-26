/** What Resend says about a sender, word for word on 25 December 2026. A batch has no other sign for it. If the words change, the email counts as refused. */
const WORDS = /is not verified|Invalid `from` field/;

/** Is the sender wrong, and not this email? Then every other email fails as well, until somebody repairs it. */
export const isAboutSender = (message: string | undefined) =>
  message !== undefined && WORDS.test(message);
