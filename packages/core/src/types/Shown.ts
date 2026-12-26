import type { Recipient } from "src/types/Recipient";

/**
 * The common content of a notification, as every channel gets it. `unsubscribe` is there for `news`.
 *
 * @example
 * ```ts
 * const content = ({ title, text }: Shown) => ({ title, text });
 * ```
 */
export type Shown = {
  title: string;
  text: string;
  link: string;
  unsubscribe: string | null;
  to: Recipient;
};
