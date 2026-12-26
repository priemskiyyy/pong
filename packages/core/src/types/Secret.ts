/**
 * A value that waits sealed, made with `secret()`. Only the own content of a channel with `secrets: "allowed"` can read it.
 *
 * @example
 * ```ts
 * const code = secret(z.string());
 * ```
 */
export type Secret<Schema = unknown> = {
  "~pong": { type: "secret"; schema: Schema };
};
