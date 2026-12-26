/**
 * What every push says, whatever else is in it.
 *
 * @example
 * ```ts
 * const words: PushWords = { title: "Ann in Design", body: "Look at this", badge: 3 };
 * ```
 */
export type PushWords = {
  title: string;
  body: string;
  /** The number on the icon of the app, on an iPhone. */
  badge?: number;
};
