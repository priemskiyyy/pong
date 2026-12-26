import type { Answer } from "@priemskiyyy/pong";
import { readError } from "src/sending/readError";
import { toEmail } from "src/sending/toEmail";
import type { EmailMessage } from "src/types/internal/EmailMessage";
import type { ResendClient } from "src/types/internal/ResendClient";

/** One email, or an error if nobody knows whether it was sent. */
export const sendAlone = async (
  { emails }: Pick<ResendClient, "emails">,
  message: EmailMessage,
  signal: AbortSignal,
): Promise<Answer<"webhook"> | Error> => {
  const { data, error, headers } = await emails.send(toEmail(message), {
    idempotencyKey: message.key,
    signal,
  });

  if (error !== null) {
    return readError(error, headers);
  }

  return { status: "submitted", id: data.id };
};
