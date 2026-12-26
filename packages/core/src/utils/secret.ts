import type { Secret } from "src/types/Secret";
import type { StandardSchema } from "src/types/StandardSchema";

/**
 * A value that is stored sealed. Only the own content of a channel with `secrets: "allowed"` gets it.
 *
 * @example
 * ```ts
 * data: { code: secret(z.string()) }
 * ```
 */
export const secret = <Schema extends StandardSchema>(
  schema: Schema,
): Secret<Schema> => ({ "~pong": { type: "secret", schema } });
