import { getChoice } from "src/engine/people/getChoice";
import { isOn } from "src/engine/people/isOn";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Choice } from "src/types/internal/Choice";

/** What a plugin sees. Both switches have to be on. */
export const getPreference = (
  app: Pick<AppImplementation, "renamed" | "notifications">,
  choices: Choice[],
  notification: { name: string; channel: string },
) => {
  if (!isOn(choices, notification.channel)) {
    return false;
  }

  return getChoice(app, choices, notification);
};
