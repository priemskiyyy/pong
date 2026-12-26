import type { ReactElement } from "react";

/**
 * What an email says. Without `from`, it comes from the address that `resend()` was given.
 *
 * @example
 * ```tsx
 * const content: EmailContent = {
 *   subject: `Your receipt for ${order.id}`,
 *   body: <Receipt order={order} />,
 *   attachments: [{ name: "receipt.pdf", content: pdf }],
 * };
 * ```
 */
export type EmailContent = {
  subject: string;
  body: ReactElement;
  from?: string;
  replyTo?: string;
  cc?: string[];
  attachments?: { name: string; content: Uint8Array }[];
};
