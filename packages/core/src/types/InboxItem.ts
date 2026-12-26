/**
 * One line of an inbox.
 *
 * @example
 * ```ts
 * const isNew = (item: InboxItem) => item.seen === null;
 * ```
 */
export type InboxItem = {
  id: string;
  notification: string;
  title: string;
  text: string;
  link: string;
  sent: Date;
  seen: Date | null;
};
