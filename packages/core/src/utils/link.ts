import type { Link } from "src/types/Link";

/**
 * A page outside the app. A channel that opens pages of the app, such as a push, cannot take it.
 *
 * @example
 * ```ts
 * opens: link(`https://acme.com/join/${team.id}`)
 * ```
 */
export function link(url: `https://${string}`): Link;

export function link(url: string) {
  return url;
}
