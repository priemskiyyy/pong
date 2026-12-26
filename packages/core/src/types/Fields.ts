import type { Entity } from "src/types/Entity";
import type { Secret } from "src/types/Secret";
import type { StandardSchema } from "src/types/StandardSchema";

/**
 * What a notification is about: entities, schemas and secrets, each under its name.
 *
 * @example
 * ```ts
 * const data = { message, room } satisfies Fields;
 * ```
 */
export type Fields = { [field: string]: StandardSchema | Entity | Secret };
