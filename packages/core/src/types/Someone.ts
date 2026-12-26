import type { IdOf } from "src/types/internal/IdOf";

/**
 * One person of any kind, named by that kind.
 *
 * @example
 * ```ts
 * const who: Someone<typeof people> = { user: { id } };
 * ```
 */
export type Someone<Recipients> = {
  [Recipient in keyof Recipients]: {
    [Name in Recipient]: IdOf<Recipients[Name]>;
  } & { [Name in Exclude<keyof Recipients, Recipient>]?: undefined };
}[keyof Recipients];
