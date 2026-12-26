import { adoptField } from "src/effect/schemas/adoptField";
import type { DefineEffectNotification } from "src/effect/types/internal/DefineEffectNotification";
import type { Needs } from "src/effect/types/internal/Needs";
import { readNotification } from "src/engine/setup/readNotification";
import type { NotificationDefinition } from "src/types/internal/NotificationDefinition";
import type { Notification } from "src/types/Notification";

type Definition = Omit<NotificationDefinition, "data"> & {
  data: { [name: string]: unknown };
};

/** `pong.notification`, which knows the channels and people of this Pong, and takes an Effect Schema as it is. */
export function createEffectDefine<
  Channels,
  Recipients,
  Unlocked,
>(): DefineEffectNotification<Channels, Recipients, Unlocked>;

export function createEffectDefine(): (
  definition: never,
) => Notification & Needs {
  return ({ data, ...definition }: Definition) => ({
    "~needs": {},
    "~pong": {
      type: "notification",
      implementation: readNotification({
        ...definition,
        data: Object.fromEntries(
          Object.entries(data).map(([name, field]) => [
            name,
            adoptField(name, field),
          ]),
        ),
      }),
    },
  });
}
