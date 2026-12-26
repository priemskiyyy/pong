import type { Answer } from "@priemskiyyy/pong";
import { isAboutSender } from "src/sending/isAboutSender";
import { readError } from "src/sending/readError";
import { toEmail } from "src/sending/toEmail";
import { waitForSender } from "src/sending/waitForSender";
import type { EmailMessage } from "src/types/internal/EmailMessage";
import type { ResendClient } from "src/types/internal/ResendClient";

/** All of them in one request with one key. If one is refused, the others still go. If the request breaks, nobody knows about any of them. */
export const sendTogether = async (
  { batch }: Pick<ResendClient, "batch">,
  {
    key,
    messages,
    signal,
  }: { key: string; messages: EmailMessage[]; signal: AbortSignal },
): Promise<(Answer<"webhook"> | Error)[]> => {
  const { data, error, headers } = await batch.send(messages.map(toEmail), {
    idempotencyKey: key,
    batchValidation: "permissive",
    signal,
  });

  const answerAll = (answer: Answer<"webhook"> | Error) =>
    messages.map(() => answer);

  if (error !== null) {
    return answerAll(readError(error, headers));
  }

  // The ids of those that were taken, in their order, and the places of those that were not.
  const ids = data.data.map(({ id }) => id);

  const refused = new Map(
    data.errors?.map(({ index, message }) => [index, message]),
  );

  if (ids.length + refused.size !== messages.length) {
    return answerAll(
      new Error(
        `Resend took ${ids.length} emails of ${messages.length} and refused ${refused.size}`,
      ),
    );
  }

  return messages.map((_, index): Answer<"webhook"> => {
    if (isAboutSender(refused.get(index))) {
      return waitForSender();
    }

    const id = refused.has(index) ? undefined : ids.shift();

    if (id === undefined) {
      return { status: "rejected", reason: "refused" };
    }

    return { status: "submitted", id };
  });
};
