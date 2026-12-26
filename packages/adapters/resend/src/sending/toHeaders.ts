import type { EmailMessage } from "src/types/internal/EmailMessage";

/** `unsubscribe` gives the mail app its button, and `group` keeps the emails of a group in one thread. */
export const toHeaders = ({
  unsubscribe,
  group,
}: Pick<EmailMessage, "unsubscribe" | "group">) => ({
  ...(unsubscribe !== null && {
    "List-Unsubscribe": `<${unsubscribe}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  }),
  ...(group !== null && {
    References: `<${group.id}@pong>`,
  }),
});
