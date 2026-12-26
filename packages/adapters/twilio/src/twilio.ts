import { channel } from "@priemskiyyy/pong";
import type { Channel } from "@priemskiyyy/pong";
import { isPhoneNumber } from "src/isPhoneNumber";
import { keepClient } from "src/keepClient";
import { PHONE_NUMBER } from "src/PHONE_NUMBER";
import { judgeFailure } from "src/sending/judgeFailure";
import { toRequest } from "src/sending/toRequest";
import type { SmsContent } from "src/types/SmsContent";
import type { TwilioOptions } from "src/types/TwilioOptions";

/**
 * SMS with Twilio. It may carry a `secret()`, such as a code to sign in. Twilio knows no key that would make a second request safe. So if nobody knows whether it took a message, Pong does not send it again.
 *
 * @example
 * ```ts
 * import Twilio from "twilio";
 *
 * const sms = twilio({
 *   client: () => Twilio(process.env.TWILIO_SID, process.env.TWILIO_TOKEN),
 *   from: "Acme",
 *   statusCallback: "https://acme.example/webhooks/twilio",
 * });
 * ```
 */
export const twilio = ({
  client,
  rate,
  ...options
}: TwilioOptions): Channel<
  string,
  SmsContent,
  "allowed",
  "webhook",
  "link"
> => {
  const getClient = keepClient(client);

  return channel({
    address: PHONE_NUMBER,
    // The text is left out, because every 160 characters cost one more SMS.
    content: ({ title, link }): SmsContent => ({ text: `${title} ${link}` }),
    send: async (message) => {
      if (!isPhoneNumber(message.address)) {
        return { status: "rejected", reason: "refused" };
      }

      const made = getClient();

      if (made === null) {
        return {
          status: "busy",
          because: new Error(
            "The client of Twilio cannot be made. Are its account and its token right?",
          ),
        };
      }

      try {
        const { sid } = await made.messages.create(
          toRequest(message, options, Date.now()),
        );

        return { status: "submitted", id: sid };
      } catch (error) {
        const answer = judgeFailure(error);

        if (answer instanceof Error) {
          throw answer;
        }

        return answer;
      }
    },
    secrets: "allowed",
    confirms: "webhook",
    ...(rate !== undefined && { rate: { total: rate } }),
  });
};
