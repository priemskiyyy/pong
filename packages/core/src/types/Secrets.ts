/**
 * May a channel carry a `secret()`? Only where one person reads it, so not on a lock screen and not in a Slack channel.
 *
 * @example
 * ```ts
 * const secrets: Secrets = "allowed";
 * ```
 */
export type Secrets = "never" | "allowed";
