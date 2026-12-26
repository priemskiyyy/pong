import { isStillComing } from "src/receiving/isStillComing";
import { toConfirmation } from "src/receiving/toConfirmation";
import { verifyRequest } from "src/receiving/verifyRequest";
import type { ResendWebhookOptions } from "src/types/ResendWebhookOptions";

/**
 * Tells Pong what became of an email: that it arrived, that the address is dead, or that somebody called it spam. It takes a request and answers it, so it fits into every framework that knows `Request` and `Response`. Without the right signature, the answer is 401 and nothing happens.
 *
 * @example
 * ```ts
 * export const POST = resendWebhook({
 *   client: () => new Resend(process.env.RESEND_API_KEY),
 *   secret: process.env.RESEND_WEBHOOK_SECRET ?? "",
 *   confirm: confirm.email,
 * });
 * ```
 */
export const resendWebhook =
  ({ client, secret, confirm }: ResendWebhookOptions) =>
  async (request: Request): Promise<Response> => {
    const event = await verifyRequest({ client, secret }, request);

    if (event === null) {
      return new Response("The signature is wrong", { status: 401 });
    }

    const confirmation = toConfirmation(event);

    if (confirmation === null || !("email_id" in event.data)) {
      return new Response("Not needed");
    }

    const { status } = await confirm({ id: event.data.email_id }, confirmation);

    if (status === "unknown-message" && isStillComing(event, Date.now())) {
      return new Response("Nobody knows this email yet", { status: 503 });
    }

    return new Response("Thank you");
  };
