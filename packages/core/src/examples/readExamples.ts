import { refuse } from "src/engine/setup/refuse";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Example } from "src/types/internal/Example";
import type { GivenShowcase } from "src/types/internal/GivenShowcase";

/** By the name of the notification, and at least one for each. */
export const readExamples = (
  { notifications }: Pick<AppImplementation, "notifications">,
  examples: GivenShowcase["examples"],
): Map<string, Example[]> => {
  const given = new Map(
    Object.entries(examples).flatMap(([feature, named]) =>
      Object.entries(named).map(([name, list]): [string, Example[]] => [
        `${feature}.${name}`,
        list,
      ]),
    ),
  );

  for (const name of given.keys()) {
    if (!notifications.has(name)) {
      refuse(`There is an example for ${name}, but nobody serves it`);
    }
  }

  for (const name of notifications.keys()) {
    if ((given.get(name) ?? []).length === 0) {
      refuse(`${name} needs at least one example`);
    }
  }

  return given;
};
