import type { EffectSchema } from "src/types/internal/EffectSchema";
import type { Secret } from "src/types/Secret";
import type { StandardSchema } from "src/types/StandardSchema";

/**
 * The same as `secret()` of the core, and it takes an Effect Schema as it is.
 *
 * @example
 * ```ts
 * data: { code: secret(Schema.String) }
 * ```
 */
export const secret = <Schema extends EffectSchema | StandardSchema>(
  schema: Schema,
): Secret<Schema> => ({ "~pong": { type: "secret", schema } });
