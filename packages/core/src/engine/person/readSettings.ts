import { getChoice } from "src/engine/people/getChoice";
import { isOn } from "src/engine/people/isOn";
import { isSwitchable } from "src/engine/person/isSwitchable";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Choice } from "src/types/internal/Choice";

type Switches = { [channel: string]: boolean };

/** Every switch of a person, for a page of settings. An app has channels that never reach them, and what is urgent cannot be switched off at all. */
export const readSettings = (
  app: AppImplementation,
  who: string,
  choices: Choice[],
) => {
  const each: { [feature: string]: { [name: string]: Switches } } = {};

  for (const [name, notification] of app.notifications) {
    if (!isSwitchable(notification, who)) {
      continue;
    }

    const [feature = "", title = ""] = name.split(".");

    const switches = Object.fromEntries(
      [...notification.channels.keys()].map((channel) => [
        channel,
        getChoice(app, choices, { name, channel }) ??
          notification.kind !== "news",
      ]),
    );

    each[feature] = { ...each[feature], [title]: switches };
  }

  const switched = new Set(
    Object.values(each).flatMap((feature) =>
      Object.values(feature).flatMap(Object.keys),
    ),
  );

  const all: Switches = Object.fromEntries(
    [...switched].map((channel) => [channel, isOn(choices, channel)]),
  );

  return { all, each };
};
