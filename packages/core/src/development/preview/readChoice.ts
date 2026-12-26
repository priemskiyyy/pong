import type { Choice } from "src/development/preview/types/Choice";
import { getNotification } from "src/engine/getNotification";
import { readSettings } from "src/engine/person/readSettings";
import { readClock } from "src/engine/time/readClock";
import { listOccasions } from "src/examples/listOccasions";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Showcase } from "src/types/internal/Showcase";
import { PongError } from "src/utils/PongError";

const NOON = "12:00";

/** The one in this place, or the first one if there is none. */
const pick = <Item>(list: Item[], place: string | null) => {
  const wanted = Number(place ?? 0);
  const index = list[wanted] === undefined ? 0 : wanted;
  const item = list[index];

  if (item === undefined) {
    throw new Error("There is nothing to choose from");
  }

  return { list, index, item };
};

const readTime = (clock: string | null) => {
  if (clock === null) {
    return NOON;
  }

  try {
    readClock(clock);

    return clock;
  } catch (error) {
    if (error instanceof PongError) {
      return NOON;
    }

    throw error;
  }
};

/** What is on for this person until they change it, or `null` if they cannot. */
const readDefaults = (app: AppImplementation, name: string) => {
  const { kind, who } = getNotification(app, name);
  const wanted = kind === "news" ? "news" : "preferences";

  const isUnlocked = app.plugins.some(
    ({ unlocks }) => unlocks?.type === wanted,
  );

  const [feature = "", title = ""] = name.split(".");
  const { [feature]: titles = {} } = readSettings(app, who, []).each;
  const { [title]: switches } = titles;

  if (!isUnlocked || switches === undefined) {
    return null;
  }

  return new Map(Object.entries(switches));
};

const readWants = (
  defaults: Map<string, boolean> | null,
  search: URLSearchParams,
) => {
  // A box without a tick is not sent, so the form says that it was asked.
  if (defaults === null || !search.has("asked")) {
    return defaults;
  }

  const wants = search.getAll("wants");

  return new Map(
    [...defaults.keys()].map((channel) => [channel, wants.includes(channel)]),
  );
};

/** An address can say anything. Whatever is not there becomes the first one. */
export const readChoice = async (
  app: AppImplementation,
  { examples, people }: Showcase,
  search: URLSearchParams,
): Promise<Choice> => {
  const [first = ""] = app.notifications.keys();
  const wanted = search.get("notification") ?? first;
  const name = app.notifications.has(wanted) ? wanted : first;
  const notification = getNotification(app, name);
  const occasions = await listOccasions(app, name, examples.get(name) ?? []);

  return {
    name,
    notification,
    person: pick(people.get(notification.who) ?? [], search.get("person")),
    occasion: pick(occasions, search.get("example")),
    clock: readTime(search.get("time")),
    wants: readWants(readDefaults(app, name), search),
  };
};
