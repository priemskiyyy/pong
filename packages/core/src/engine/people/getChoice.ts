import { getNames } from "src/engine/getNames";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Choice } from "src/types/internal/Choice";

/** What somebody chose for one notification, also under a name that it had before. Without a choice, the default counts. */
export const getChoice = (
  app: Pick<AppImplementation, "renamed" | "notifications">,
  choices: Choice[],
  { name, channel }: { name: string; channel: string },
) => {
  for (const known of getNames(app, name)) {
    const chosen = choices.find(
      (one) => one.name === known && one.channel === channel,
    );

    if (chosen !== undefined) {
      return chosen.wanted;
    }
  }

  if (app.notifications.get(name)?.channels.get(channel)?.startsOff === true) {
    return false;
  }

  return null;
};
