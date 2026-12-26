import type { LockedNotification } from "src/types/internal/LockedNotification";

/**
 * What `pong.lock.json` holds: every notification as it was when somebody last said yes to it, because messages that wait were stored that way.
 *
 * @example
 * ```ts
 * const lock: Lock = { version: 1, notifications: {} };
 * ```
 */
export type Lock = {
  version: 1;
  /** By name, such as `"chat.newMessage"`. */
  notifications: { [name: string]: LockedNotification };
};
