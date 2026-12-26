import { readSettings } from "src/engine/person/readSettings";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Choice } from "src/types/internal/Choice";

type Each = ReturnType<typeof readSettings>["each"];

/** An app on a phone can be older than a rename, and its screen still looks for the old name. */
const withOldNames = ({ renamed }: AppImplementation, each: Each) => {
  const known = { ...each };

  for (const [old, today] of renamed) {
    const [feature = "", title = ""] = today.split(".");
    const [oldFeature = "", oldTitle = ""] = old.split(".");
    const { [feature]: titles = {} } = each;
    const { [title]: switches } = titles;

    if (switches !== undefined) {
      known[oldFeature] = { ...known[oldFeature], [oldTitle]: switches };
    }
  }

  return known;
};

/** The settings of a person for the app on their phone. */
export const listSwitches = (
  app: AppImplementation,
  who: string,
  choices: Choice[],
) => {
  const { all, each } = readSettings(app, who, choices);

  return { all, each: withOldNames(app, each) };
};
