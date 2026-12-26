import type { Brand } from "src/types/Brand";

/**
 * A page outside the app, made with `link()`. A channel that can only open pages of the app does not take it.
 *
 * @example
 * ```ts
 * const invite: Link = link("https://acme.com/join");
 * ```
 */
export type Link = Brand<`https://${string}`, "link">;
