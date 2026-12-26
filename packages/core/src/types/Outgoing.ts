import type { Kind } from "src/types/Kind";
import type { Opened } from "src/types/Opened";
import type { Opens } from "src/types/Opens";

/**
 * One message on its way to a provider. If nobody knows whether it arrived, it comes again with the same `key` and the same `content`. After a "busy", both are new.
 *
 * @example
 * ```ts
 * const send = async ({ key, address, content }: Outgoing<string, { text: string }>) =>
 *   client.send(address, content.text, { idempotencyKey: key });
 * ```
 */
export type Outgoing<
  Address = unknown,
  Content = unknown,
  Opening extends Opens = Opens,
> = {
  key: string;
  address: Address;
  content: Content;
  /** The page of the app that it opens, for a channel with `opens: "page"`. A channel for links has its link in `content`. */
  page: { page: Opened; link: null }[Opening];
  /** After this moment it is useless. Hand it on, or a phone that was off still rings tomorrow. */
  expires: Date;
  /** For tags, and for a push that may break through at night. */
  notification: { name: string; kind: Kind };
  /** The same for all messages of a group: replaces the last push, or keeps emails in one thread. */
  group: { id: string } | null;
  /** For the `List-Unsubscribe` header. */
  unsubscribe: string | null;
};
