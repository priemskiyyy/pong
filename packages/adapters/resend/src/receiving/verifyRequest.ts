import type { WebhookEventPayload } from "resend";
import { makeClient } from "src/makeClient";
import type { ResendWebhookOptions } from "src/types/ResendWebhookOptions";

/** What Resend says, or `null` if somebody else says it. A secret that is no secret throws, because then nobody could ever tell. */
export const verifyRequest = async (
  { client, secret }: Pick<ResendWebhookOptions, "client" | "secret">,
  request: Request,
): Promise<WebhookEventPayload | null> => {
  const payload = await request.text();
  const made = makeClient(client);

  if (made === null) {
    throw new Error("The client of Resend cannot be made. Is its key right?");
  }

  try {
    return made.webhooks.verify({
      payload,
      headers: {
        id: request.headers.get("svix-id") ?? "",
        timestamp: request.headers.get("svix-timestamp") ?? "",
        signature: request.headers.get("svix-signature") ?? "",
      },
      webhookSecret: secret,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "WebhookVerificationError") {
      return null;
    }

    throw error;
  }
};
