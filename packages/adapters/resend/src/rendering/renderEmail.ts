import { toBase64 } from "src/rendering/toBase64";
import type { EmailContent } from "src/types/EmailContent";
import type { PlainEmail } from "src/types/internal/PlainEmail";
import type { ResendOptions } from "src/types/ResendOptions";

/** Turns React into an email that can wait in a database. Only what an email of ours has goes on: a helper of the app may return more, such as a `bcc`, and that compiles. */
export const renderEmail = async (
  { subject, body, from, replyTo, cc, attachments = [] }: EmailContent,
  { from: sender, react }: Pick<ResendOptions, "from" | "react">,
): Promise<PlainEmail> => {
  const html = await react.render(body);

  return {
    from: from ?? sender,
    subject,
    html,
    text: react.toPlainText(html),
    ...(replyTo !== undefined && { replyTo }),
    ...(cc !== undefined && { cc }),
    attachments: attachments.map(({ name, content }) => ({
      name,
      content: toBase64(content),
    })),
  };
};
