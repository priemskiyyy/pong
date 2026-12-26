import type { Definition } from "src/types/internal/Definition";
import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";

/**
 * The description of a notification, made with `pong.notification()`. It is sent only after it was given to `serve()`. Let TypeScript infer its type, or it forgets its data and its channels.
 *
 * @example
 * ```ts
 * const all: { [name: string]: Notification } = { newMessage, incomingCall };
 * ```
 */
export type Notification<Described extends Definition = Definition> = {
  "~pong": {
    type: "notification";
    types?: { definition: Described } | undefined;
    implementation: NotificationImplementation;
  };
};
