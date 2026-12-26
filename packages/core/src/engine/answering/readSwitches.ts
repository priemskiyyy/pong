import { listSwitches } from "src/engine/answering/listSwitches";
import { getToday } from "src/engine/getToday";
import { EVERYTHING } from "src/engine/people/EVERYTHING";
import { isSwitchable } from "src/engine/person/isSwitchable";
import { readChoices } from "src/engine/person/readChoices";
import { isRecord } from "src/engine/values/isRecord";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Choice } from "src/types/internal/Choice";
import { PongError } from "src/utils/PongError";

type Someone = { app: AppImplementation; who: string };

const createRefusal = (name: string) =>
  new PongError({
    code: "INVALID_DATA",
    message: `This person has no switches for ${name}`,
  });

const readOne = ({ app, who }: Someone, old: string, channels: unknown) => {
  // An app on a phone can be older than a rename.
  const name = getToday(app, old);
  const notification = app.notifications.get(name);

  if (
    notification === undefined ||
    !isSwitchable(notification, who) ||
    !isRecord(channels)
  ) {
    throw createRefusal(old);
  }

  return readChoices(name, channels, notification.channels.keys());
};

/** The switches that the app wants to change, all of them or none. */
export const readSwitches = (
  someone: Someone,
  { all, each }: { all: object; each: object },
): Choice[] => {
  const { app, who } = someone;
  const features: [string, unknown][] = Object.entries(each);

  const small = features.flatMap(([feature, names]) => {
    if (!isRecord(names)) {
      throw createRefusal(feature);
    }

    return Object.entries(names).flatMap(([title, channels]) =>
      readOne(someone, `${feature}.${title}`, channels),
    );
  });

  const big = Object.keys(listSwitches(app, who, []).all);
  const choices = [...readChoices(EVERYTHING, all, big), ...small];

  if (choices.length === 0) {
    throw new PongError({
      code: "INVALID_DATA",
      message: "Say which switch: { all: { push: false } }",
    });
  }

  return choices;
};
