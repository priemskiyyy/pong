import type { Webhooks } from "@priemskiyyy/pong";
import type { twilio } from "src/twilio";

/**
 * What `twilioWebhook()` needs. `url` is the same one that `twilio()` got as `statusCallback`, because it is part of what Twilio signs, and a server behind a proxy does not know it.
 *
 * @example
 * ```ts
 * import Twilio from "twilio";
 *
 * const options: TwilioWebhookOptions = {
 *   authToken: process.env.TWILIO_TOKEN ?? "",
 *   url: "https://acme.example/webhooks/twilio",
 *   validate: Twilio.validateRequest,
 *   confirm: confirm.sms,
 * };
 * ```
 */
export type TwilioWebhookOptions = {
  authToken: string;
  url: string;
  /** `validateRequest` of the SDK. */
  validate: (
    authToken: string,
    signature: string,
    url: string,
    fields: { [name: string]: string },
  ) => boolean;
  confirm: Webhooks<{ sms: ReturnType<typeof twilio> }>["sms"];
};
