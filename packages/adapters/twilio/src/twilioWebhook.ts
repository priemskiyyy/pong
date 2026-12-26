import { confirmPatiently } from "src/receiving/confirmPatiently";
import { toConfirmation } from "src/receiving/toConfirmation";
import type { TwilioWebhookOptions } from "src/types/TwilioWebhookOptions";

/**
 * Tells Pong what became of an SMS: that it arrived, that it did not, or that somebody wants no more of them. It takes a request and answers it, so it fits into every framework that knows `Request` and `Response`. Without the right signature, the answer is 401 and nothing happens.
 *
 * @example
 * ```ts
 * import Twilio from "twilio";
 *
 * export const POST = twilioWebhook({
 *   authToken: process.env.TWILIO_TOKEN ?? "",
 *   url: "https://acme.example/webhooks/twilio",
 *   validate: Twilio.validateRequest,
 *   confirm: confirm.sms,
 * });
 * ```
 */
export const twilioWebhook = ({
  authToken,
  url,
  validate,
  confirm,
}: TwilioWebhookOptions) => {
  // What comes after it is for Twilio, and never on its way.
  const [signed = url] = url.split("#");

  return async (request: Request): Promise<Response> => {
    // Everybody can sign with an empty token.
    if (authToken.trim() === "") {
      throw new Error("twilioWebhook() needs the auth token of Twilio");
    }

    const fields = Object.fromEntries(
      new URLSearchParams(await request.text()),
    );

    const signature = request.headers.get("x-twilio-signature") ?? "";

    if (!validate(authToken, signature, signed, fields)) {
      return new Response("The signature is wrong", { status: 401 });
    }

    const confirmation = toConfirmation(fields);
    const { MessageSid } = fields;

    if (confirmation === null || MessageSid === undefined) {
      return new Response("Not needed");
    }

    const status = await confirmPatiently(confirm, MessageSid, confirmation);

    if (status === "unknown-message") {
      return new Response("Nobody knows this message", { status: 503 });
    }

    return new Response("Thank you");
  };
};
