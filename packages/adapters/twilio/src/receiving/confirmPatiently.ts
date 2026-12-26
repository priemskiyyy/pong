import type { Confirmation } from "@priemskiyyy/pong";
import type { TwilioWebhookOptions } from "src/types/TwilioWebhookOptions";

/** Twilio waits 15 seconds for an answer, and does not come again because of a 503. */
const PAUSES = [1_000, 2_000, 4_000];

/** Twilio can be faster than the answer to our own request. Then nobody knows this message yet, but soon. */
export const confirmPatiently = async (
  confirm: TwilioWebhookOptions["confirm"],
  id: string,
  confirmation: Confirmation,
) => {
  for (const pause of PAUSES) {
    const { status } = await confirm({ id }, confirmation);

    if (status === "recorded") {
      return status;
    }

    await new Promise<void>((resolve) => {
      setTimeout(resolve, pause);
    });
  }

  const { status } = await confirm({ id }, confirmation);

  return status;
};
