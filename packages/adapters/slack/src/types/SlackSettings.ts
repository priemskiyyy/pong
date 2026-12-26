/**
 * What the `WebClient` has to be made with. Without it, the SDK asks up to ten times more by itself when a connection breaks, and Slack posts the message again each time.
 *
 * @example
 * ```ts
 * const client = (settings: SlackSettings) =>
 *   new WebClient(process.env.SLACK_TOKEN, settings);
 * ```
 */
export type SlackSettings = {
  retryConfig: { retries: 0 };
  rejectRateLimitedCalls: true;
  timeout: number;
};
