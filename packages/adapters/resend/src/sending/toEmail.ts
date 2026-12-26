import { toHeaders } from "src/sending/toHeaders";
import { toLine } from "src/sending/toLine";
import { toTags } from "src/sending/toTags";
import type { EmailMessage } from "src/types/internal/EmailMessage";

/** What the SDK of Resend calls an email. */
export const toEmail = ({
  address,
  content,
  notification,
  group,
  unsubscribe,
}: EmailMessage) => {
  const { attachments, subject, ...email } = content;

  return {
    ...email,
    subject: toLine(subject),
    to: address,
    headers: toHeaders({ unsubscribe, group }),
    tags: toTags(notification),
    ...(attachments.length > 0 && {
      attachments: attachments.map(({ name, ...file }) => ({
        filename: name,
        ...file,
      })),
    }),
  };
};
