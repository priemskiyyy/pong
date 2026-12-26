import type { EmailContent } from "src/sample/channels/EmailContent";
import type { ResendOptions } from "src/sample/channels/ResendOptions";
import { Email } from "src/sample/ids/Email";
import { channel } from "src/utils/channel";

export const resend = ({ client, from, react, template }: ResendOptions) =>
  channel({
    address: Email,
    content: (shown): EmailContent => ({
      subject: shown.title,
      body: template(shown),
    }),
    render: async ({ body, attachments = [], ...email }) => {
      const html = await react.render(body);

      return {
        ...email,
        html,
        text: react.toPlainText(html),
        attachments: attachments.map(({ name, content }) => ({
          name,
          content: btoa(String.fromCharCode(...content)),
        })),
      };
    },
    send: async ({ key, address, content }) => {
      const { data, error } = await client().emails.send(
        { from, to: address, ...content },
        { idempotencyKey: key },
      );

      if (data !== null) {
        return { status: "submitted", id: data.id };
      }

      if (error?.statusCode === 429) {
        return { status: "busy" };
      }

      if (typeof error?.statusCode === "number" && error.statusCode < 500) {
        return { status: "rejected", reason: "refused" };
      }

      throw new Error(error?.name);
    },
    secrets: "allowed",
    idempotent: "24h",
    confirms: "webhook",
  });
