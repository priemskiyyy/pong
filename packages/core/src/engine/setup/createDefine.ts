import { readNotification } from "src/engine/setup/readNotification";
import type { DefineNotification } from "src/types/internal/DefineNotification";
import type { NotificationDefinition } from "src/types/internal/NotificationDefinition";
import type { Notification } from "src/types/Notification";

/** `pong.notification`, which knows the channels and people of this Pong. */
export function createDefine<
  Channels,
  Recipients,
  Unlocked,
>(): DefineNotification<Channels, Recipients, Unlocked>;

export function createDefine(): (definition: never) => Notification {
  return (definition: NotificationDefinition) => ({
    "~pong": {
      type: "notification",
      implementation: readNotification(definition),
    },
  });
}
