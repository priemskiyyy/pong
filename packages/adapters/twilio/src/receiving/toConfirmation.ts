import type { Confirmation } from "@priemskiyyy/pong";
import { STOPPED } from "src/STOPPED";

/** What Twilio says about an SMS that it took. `null` if that is not the end of it. Twilio warns that its codes for a message that did not arrive can change, and most of them are for today. So none of them calls a number dead. */
export const toConfirmation = ({
  MessageStatus,
  ErrorCode,
}: {
  [field: string]: string;
}): Confirmation | null => {
  // `read` is for others than SMS.
  if (MessageStatus === "delivered" || MessageStatus === "read") {
    return { status: "delivered" };
  }

  if (
    MessageStatus !== "undelivered" &&
    MessageStatus !== "failed" &&
    MessageStatus !== "canceled"
  ) {
    return null;
  }

  return { status: ErrorCode === `${STOPPED}` ? "unwanted" : "refused" };
};
