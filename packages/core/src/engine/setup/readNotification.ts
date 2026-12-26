import { readField } from "src/engine/setup/readField";
import { readPlan } from "src/engine/setup/readPlan";
import { refuseCircles } from "src/engine/setup/refuseCircles";
import { toMilliseconds } from "src/engine/values/toMilliseconds";
import type { Duration } from "src/types/Duration";
import type { ChannelPlan } from "src/types/internal/ChannelPlan";
import type { NotificationDefinition } from "src/types/internal/NotificationDefinition";
import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";
import type { Kind } from "src/types/Kind";

/** After this time it is too late to be useful. */
const EXPIRES = { urgent: "10m", activity: "1d", news: "3d" } satisfies {
  [Name in Kind]: Duration;
};

/** Turns what somebody wrote into what the engine works with, once. */
export const readNotification = (
  definition: NotificationDefinition,
): NotificationImplementation => {
  const { kind, to, data, access, channels, content } = definition;
  const { group, unique, expires, relevant, limit, again } = definition;

  const plans = new Map(
    Object.entries(channels).flatMap(
      ([channel, use]): [string, ChannelPlan][] => {
        if (use === undefined) {
          return [];
        }

        return [[channel, readPlan(use)]];
      },
    ),
  );

  refuseCircles(plans);

  return {
    kind,
    who: to,
    fields: new Map(
      Object.entries(data).map(([name, field]) => [
        name,
        readField(name, field),
      ]),
    ),
    access,
    channels: plans,
    content,
    group:
      group === undefined
        ? null
        : { by: group.by, within: toMilliseconds(group.within) },
    unique: unique ?? null,
    expires: toMilliseconds(expires ?? EXPIRES[kind]),
    relevant: relevant ?? null,
    limit:
      limit === undefined
        ? null
        : { max: limit.max, within: toMilliseconds(limit.within) },
    again: again === undefined ? null : { after: toMilliseconds(again.after) },
  };
};
