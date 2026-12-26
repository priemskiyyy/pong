import type { WebhookEventPayload } from "resend";
import { TAG } from "src/TAG";

const HOUR = 3_600_000;

/** Resend can be faster than the answer to our own request, so it has to come again. But not for an email that Pong did not send, and not for one that Pong has forgotten since. */
export const isStillComing = ({ data }: WebhookEventPayload, now: number) =>
  "tags" in data &&
  data.tags?.[TAG] !== undefined &&
  now - Date.parse(data.created_at) < HOUR;
