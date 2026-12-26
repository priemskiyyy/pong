import { channel } from "@priemskiyyy/pong";
import type { Answer, Channel } from "@priemskiyyy/pong";
import { EMAIL_ADDRESS } from "src/EMAIL_ADDRESS";
import { makeClient } from "src/makeClient";
import { renderEmail } from "src/rendering/renderEmail";
import { sendAlone } from "src/sending/sendAlone";
import { sendTogether } from "src/sending/sendTogether";
import type { EmailContent } from "src/types/EmailContent";
import type { ResendOptions } from "src/types/ResendOptions";

/** Up to so many emails in one request. */
const MAX = 100;

/** Without a client nothing left, so the emails can wait. */
const wait = (): Answer<"webhook"> => ({
  status: "busy",
  because: new Error("The client of Resend cannot be made. Is its key right?"),
});

/**
 * Emails with Resend and React Email. What is due together goes out in one request. Resend remembers a key for a day, so if nobody knows whether an email went out, Pong asks again and it still arrives once.
 *
 * @example
 * ```ts
 * import { render, toPlainText } from "react-email";
 * import { Resend } from "resend";
 *
 * const email = resend({
 *   client: () => new Resend(process.env.RESEND_API_KEY),
 *   from: "Acme <hi@acme.com>",
 *   react: { render, toPlainText },
 *   template: Basic,
 * });
 * ```
 */
export const resend = ({
  client,
  from,
  react,
  template,
  rate,
}: ResendOptions): Channel<
  string,
  EmailContent,
  "allowed",
  "webhook",
  "link"
> =>
  channel({
    address: EMAIL_ADDRESS,
    content: (shown): EmailContent => ({
      subject: shown.title,
      body: template(shown),
    }),
    render: (content) => renderEmail(content, { from, react }),
    send: async ({ signal, ...message }) => {
      const made = makeClient(client);

      if (made === null) {
        return wait();
      }

      const answer = await sendAlone(made, message, signal);

      if (answer instanceof Error) {
        throw answer;
      }

      return answer;
    },
    batch: {
      max: MAX,
      // Resend takes no attachments in a batch.
      fits: ({ content }) => content.attachments.length === 0,
      send: async (batch) => {
        const made = makeClient(client);

        if (made === null) {
          const answer = wait();

          return batch.messages.map(() => answer);
        }

        return sendTogether(made, batch);
      },
    },
    secrets: "allowed",
    idempotent: "24h",
    confirms: "webhook",
    ...(rate !== undefined && { rate: { total: rate } }),
  });
