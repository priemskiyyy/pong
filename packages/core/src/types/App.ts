import type { GivenOf } from "src/types/internal/GivenOf";
import type { Page } from "src/types/Page";

/**
 * One function for each page of the app. `opens` takes what it returns.
 *
 * @example
 * ```ts
 * const opens = app.room({ id: room.id });
 * ```
 */
export type App<Schema> = {
  [Name in keyof Schema]: (
    data: Schema[Name] extends { schema: infer PageSchema }
      ? GivenOf<PageSchema>
      : never,
  ) => Page;
};
