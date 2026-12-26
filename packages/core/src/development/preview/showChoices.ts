import { describePerson } from "src/development/page/describePerson";
import { html } from "src/development/page/html";
import { getAddress } from "src/development/preview/getAddress";
import { showTabs } from "src/development/preview/showTabs";
import type { Choice } from "src/development/preview/types/Choice";

/** What is open, for whom, and with which example. */
export const showChoices = (choice: Choice) => {
  const { name, notification, person, occasion } = choice;
  const { who } = notification;

  return html`<header id="choices" data-part>
    <h1>${name}</h1>
    ${showTabs(
      "For",
      person.list.map(({ id, locale }, index) => ({
        id: `person-${index}`,
        words: `${describePerson({ who, id })} in ${locale}`,
        address: getAddress(choice, { person: index }),
        isOpen: index === person.index,
      })),
    )}
    ${
      occasion.list.length === 1
        ? null
        : showTabs(
            "Example",
            occasion.list.map(({ label }, index) => ({
              id: `example-${index}`,
              words: label.replace("example ", ""),
              address: getAddress(choice, { example: index }),
              isOpen: index === occasion.index,
            })),
          )
    }
  </header>`;
};
