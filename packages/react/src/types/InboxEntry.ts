import type { InboxItem } from "@priemskiyyy/pong";

/**
 * One line of the inbox. `open` marks it as seen, and opens its link with what `createPongReact()` was given.
 *
 * @example
 * ```tsx
 * const Entry = ({ title, open }: InboxEntry) => <button onClick={open}>{title}</button>;
 * ```
 */
export type InboxEntry = InboxItem & { open: () => void };
