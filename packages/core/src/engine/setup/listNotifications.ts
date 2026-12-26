import { isNotification } from "src/engine/setup/isNotification";
import { refuse } from "src/engine/setup/refuse";
import { isRecord } from "src/engine/values/isRecord";
import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";
import type { Tree } from "src/types/internal/Tree";

const listFeature = (feature: string, group: unknown) => {
  if (isNotification(group)) {
    return refuse(
      `${feature} is a notification without a feature. Write { chat: { ${feature} } }`,
    );
  }

  if (!isRecord(group)) {
    return refuse(
      `${feature} is not a feature. It holds notifications by name, such as { ${feature}: { invited } }`,
    );
  }

  return Object.entries(group);
};

/** Every notification of the app with the name it is stored under, such as `chat.message`. */
export const listNotifications = (features: Tree) =>
  Object.entries(features).flatMap(([feature, group]) =>
    listFeature(feature, group).map(
      ([title, notification]): [string, NotificationImplementation] => {
        const name = `${feature}.${title}`;

        // The name is stored as one text, and it has to be clear which part is which.
        if (feature.includes(".") || title.includes(".")) {
          refuse(`A name cannot have a dot in it: ${name}`);
        }

        if (!isNotification(notification)) {
          return refuse(
            `${name} is not a notification. pong.notification() makes one`,
          );
        }

        return [name, notification["~pong"].implementation];
      },
    ),
  );
