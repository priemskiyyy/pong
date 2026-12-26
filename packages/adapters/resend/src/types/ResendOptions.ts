import type { Rate, Shown } from "@priemskiyyy/pong";
import type { ReactElement } from "react";
import type { ResendClient } from "src/types/internal/ResendClient";

/**
 * What `resend()` needs. `client` is called when something is really sent, so that nobody needs a key before that. `react` is what `react-email` exports.
 *
 * @example
 * ```ts
 * const options: ResendOptions = {
 *   client: () => new Resend(process.env.RESEND_API_KEY),
 *   from: "Acme <hi@acme.com>",
 *   react: { render, toPlainText },
 *   template: Basic,
 * };
 * ```
 */
export type ResendOptions = {
  client: () => ResendClient;
  from: string;
  react: {
    render: (body: ReactElement) => Promise<string>;
    toPlainText: (html: string) => string;
  };
  /** The email of a notification that has no `content` of its own for this channel. */
  template: (shown: Shown) => ReactElement;
  /** How many requests your account may make, if you know it. Up to 100 emails are one request. */
  rate?: Rate;
};
