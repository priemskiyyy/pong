import type { App } from "src/types/App";
import type { AppSchema } from "src/types/AppSchema";
import type { GivenOf } from "src/types/internal/GivenOf";

/**
 * The pages of the app, and for emails a link to each. The schema is the one the app gave to its own Chime. A link is made of what you give to the page, before the schema has read it.
 *
 * @example
 * ```ts
 * export const app = pages(
 *   { room: { schema: z.object({ id: RoomId }) } },
 *   { room: ({ id }) => `/rooms/${id}` },
 * );
 * ```
 */
export function pages<Schema extends AppSchema>(
  schema: Schema,
  links: {
    [Name in keyof Schema]: (data: GivenOf<Schema[Name]["schema"]>) => string;
  },
): App<Schema>;

export function pages(
  schema: AppSchema,
  links: { [page: string]: (data: object) => string },
): object {
  return Object.fromEntries(
    Object.entries(links).map(([type, getLink]) => [
      type,
      (data: object) => ({
        type,
        data,
        link: getLink(data),
        schema: schema[type]?.schema,
      }),
    ]),
  );
}
