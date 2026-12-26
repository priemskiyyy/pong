import type { PushWords } from "src/types/PushWords";

/**
 * What a push says. The app reads `url` as `data.url` when somebody taps it. Long texts are cut, because Apple and Google refuse more than 4 KiB.
 *
 * @example
 * ```ts
 * const content: PushContent = {
 *   title: "Ann in Design",
 *   body: "Look at this",
 *   url: "https://acme.com/rooms/1",
 *   badge: 3,
 * };
 * ```
 */
export type PushContent = PushWords & { url?: string };
