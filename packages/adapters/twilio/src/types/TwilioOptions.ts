import type { Rate } from "@priemskiyyy/pong";
import type { TwilioClient } from "src/types/internal/TwilioClient";

/**
 * What `twilio()` needs. `client` is called once, when something is really sent for the first time, so that nobody needs a token before that.
 *
 * @example
 * ```ts
 * const options: TwilioOptions = {
 *   client: () => Twilio(process.env.TWILIO_SID, process.env.TWILIO_TOKEN),
 *   from: "+15557122661",
 *   statusCallback: "https://acme.example/webhooks/twilio",
 * };
 * ```
 */
export type TwilioOptions = {
  client: () => TwilioClient;
  /** A number of yours, a name such as "Acme", or a messaging service that chooses one of your numbers. */
  from: string | { messagingServiceSid: string };
  /** Where Twilio tells what became of an SMS. Put `twilioWebhook()` there. Without it, Pong only knows that Twilio took it. */
  statusCallback?: string;
  /** How many Twilio takes from you, if you know it. */
  rate?: Rate;
};
