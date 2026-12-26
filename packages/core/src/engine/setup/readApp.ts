import { getNames } from "src/engine/getNames";
import { checkNotification } from "src/engine/setup/checkNotification";
import { listNotifications } from "src/engine/setup/listNotifications";
import { readRenamed } from "src/engine/setup/readRenamed";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Setup } from "src/types/internal/Setup";
import type { Tree } from "src/types/internal/Tree";

/** What `serve()` was given, checked. */
export const readApp = (
  setup: Setup,
  features: Tree,
  renames: { [old: string]: string },
): AppImplementation => {
  const { channels, people, plugins, only, development } = setup;
  const notifications = new Map(listNotifications(features));

  for (const [name, notification] of notifications) {
    checkNotification(setup, name, notification);
  }

  const renamed = readRenamed(renames, new Set(notifications.keys()));

  const known = [...channels.keys()].map((channel) => ({
    channel,
    names: [...notifications].flatMap(([name, notification]) => {
      if (!notification.channels.has(channel)) {
        return [];
      }

      return getNames({ renamed }, name);
    }),
  }));

  return {
    channels,
    people,
    plugins,
    only,
    development,
    notifications,
    renamed,
    known,
    settle: (answer) => answer,
    listen: (answer) => answer,
  };
};
