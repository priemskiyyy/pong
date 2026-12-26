import { isPerson } from "src/engine/people/isPerson";
import { refuse } from "src/engine/setup/refuse";
import { readExamples } from "src/examples/readExamples";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { GivenShowcase } from "src/types/internal/GivenShowcase";
import type { PersonRecord } from "src/types/internal/PersonRecord";
import type { Showcase } from "src/types/internal/Showcase";

const readPeople = (who: string, given: object[] = []): PersonRecord[] => {
  if (given.length === 0) {
    refuse(
      `Examples need somebody they are for: add one person to people.${who}`,
    );
  }

  return given.map((person) => {
    if (isPerson(person)) {
      return person;
    }

    return refuse(
      `people.${who} needs { id, locale, zone, addresses } for everybody, as the people of new Pong() return them`,
    );
  });
};

/** The types have checked it already. This is for a project without them, and for lists that are empty. */
export const readShowcase = (
  app: Pick<AppImplementation, "notifications">,
  { examples, people }: GivenShowcase,
): Showcase => {
  const kinds = new Set([...app.notifications.values()].map(({ who }) => who));

  if (kinds.size === 0) {
    refuse("There is no notification to show yet. Serve one first");
  }

  return {
    examples: readExamples(app, examples),
    people: new Map(
      [...kinds].map((who) => [who, readPeople(who, people[who])]),
    ),
  };
};
