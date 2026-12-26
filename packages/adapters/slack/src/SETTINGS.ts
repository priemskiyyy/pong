import type { SlackSettings } from "src/types/SlackSettings";

/** One request for each message, and no longer than Pong waits for an answer. */
export const SETTINGS: SlackSettings = {
  retryConfig: { retries: 0 },
  rejectRateLimitedCalls: true,
  timeout: 25_000,
};
