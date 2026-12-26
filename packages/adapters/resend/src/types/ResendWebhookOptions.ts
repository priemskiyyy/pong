import type { Webhooks } from "@priemskiyyy/pong";
import type { Resend } from "resend";
import type { resend } from "src/resend";

/**
 * What `resendWebhook()` needs. `secret` is the signing secret that Resend shows for this webhook, and `confirm` is the one of your channel.
 *
 * @example
 * ```ts
 * const options: ResendWebhookOptions = {
 *   client: () => new Resend(process.env.RESEND_API_KEY),
 *   secret: process.env.RESEND_WEBHOOK_SECRET ?? "",
 *   confirm: confirm.email,
 * };
 * ```
 */
export type ResendWebhookOptions = {
  client: () => { webhooks: Pick<Resend["webhooks"], "verify"> };
  secret: string;
  confirm: Webhooks<{ email: ReturnType<typeof resend> }>["email"];
};
