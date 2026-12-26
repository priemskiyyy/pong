import type { StandardSchema } from "src/types/StandardSchema";

/**
 * The pages of the app, each with the schema of what it needs to open.
 *
 * @example
 * ```ts
 * const schema = { room: { schema: z.object({ id: z.string() }) } } satisfies AppSchema;
 * ```
 */
export type AppSchema = { [page: string]: { schema: StandardSchema } };
