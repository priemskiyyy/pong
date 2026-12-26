import type { JsonObject } from "src/types/internal/JsonObject";

/**
 * One notification for one person, as a store keeps it.
 *
 * @example
 * ```ts
 * const isSeen = ({ seen }: StoredMessage) => seen !== null;
 * ```
 */
export type StoredMessage = {
  id: string;
  /** For example `"chat.newMessage"`. */
  name: string;
  person: string;
  /** What makes it the same message. `null` once the same may be sent again. */
  key: string | null;
  /** As it was sent. Secrets are sealed. `null` once its history is over, and only the key is left. */
  data: JsonObject | null;
  group: string | null;
  sent: number;
  seen: number | null;
  /** The W3C `traceparent` of the request that sent it, if a plugin follows messages. */
  trace: string | null;
};
