/**
 * What a plugin makes possible. `kind: "news"` needs `consent()`, `secret()` needs `secrets()`, and `prefer` needs `preferences()`.
 *
 * @example
 * ```ts
 * const unlock: Unlock = "news";
 * ```
 */
export type Unlock = "secrets" | "news" | "preferences";
