import type { Answer } from "@priemskiyyy/pong";

/** Nothing left, and Resend takes the email once the sender is right. So it waits, and somebody hears what to repair. */
export const waitForSender = (): Extract<Answer, { status: "busy" }> => ({
  status: "busy",
  because: new Error(
    "Resend refuses the sender. Is its domain verified, and is it an address?",
  ),
});
