import type { EmailMessage } from "src/types/internal/EmailMessage";
import type { PlainEmail } from "src/types/internal/PlainEmail";

/** One email on its way, with whatever a test wants to be different. */
export const toMessage = (
  name: string,
  {
    content,
    ...message
  }: Partial<Omit<EmailMessage, "content">> & {
    content?: Partial<PlainEmail>;
  } = {},
): EmailMessage => ({
  key: `email:${name}`,
  address: `${name}@example.com`,
  expires: new Date("2026-01-02T12:00:00Z"),
  notification: { name: "chat.newMessage", kind: "activity" },
  group: null,
  unsubscribe: null,
  page: null,
  ...message,
  content: {
    from: "Acme <hi@acme.com>",
    subject: `Hello ${name}`,
    html: `<p>${name}</p>`,
    text: name,
    attachments: [],
    ...content,
  },
});
