import type { Confirmation } from "@priemskiyyy/pong";
import type { WebhookEventPayload } from "resend";

/** What an event of Resend says about an email. `null` if it is about something else, such as an opened email. */
export const toConfirmation = (
  event: WebhookEventPayload,
): Confirmation | null => {
  if (event.type === "email.delivered") {
    return { status: "delivered" };
  }

  if (event.type === "email.complained") {
    return { status: "complained" };
  }

  if (event.type === "email.bounced") {
    // A full mailbox or a message that was rejected says nothing about the address.
    const { type, subType } = event.data.bounce;
    const isGone = type === "Permanent" && subType !== "MessageRejected";

    return { status: isGone ? "address-gone" : "refused" };
  }

  if (event.type === "email.failed" || event.type === "email.suppressed") {
    return { status: "refused" };
  }

  return null;
};
