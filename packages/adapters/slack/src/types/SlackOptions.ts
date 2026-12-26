import type { Rate } from "@priemskiyyy/pong";
import type { SlackClient } from "src/types/internal/SlackClient";
import type { SlackSettings } from "src/types/SlackSettings";

/**
 * What `slack()` needs. `client` is called when something is really posted, so that nobody needs a token before that. Hand `settings` on to the `WebClient`, or a message can arrive several times. Without them, Pong does not post.
 *
 * @example
 * ```ts
 * const options: SlackOptions = {
 *   client: (settings) => new WebClient(process.env.SLACK_TOKEN, settings),
 * };
 * ```
 */
export type SlackOptions = {
  client: (settings: SlackSettings) => SlackClient;
  /** How many messages your app may post altogether, if you know it. One in a second for each channel is the rule of Slack, and Pong keeps to it. */
  rate?: Rate;
};
