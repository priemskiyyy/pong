import { html } from "src/development/page/html";
import { getAddress } from "src/development/preview/getAddress";
import type { Choice } from "src/development/preview/types/Choice";
import type { Listed } from "src/development/preview/types/Listed";

const groupByFeature = (names: string[]) => {
  const features = new Map<string, string[]>();

  for (const name of names) {
    const [feature = ""] = name.split(".");

    features.set(feature, [...(features.get(feature) ?? []), name]);
  }

  return [...features];
};

/** Every notification, and which of them have an example that is broken. */
export const showMenu = (choice: Choice, shots: Listed[]) => {
  const names = new Set(shots.map(({ notification }) => notification));

  const broken = new Set(
    shots.flatMap(({ status, notification }) => {
      if (status === "rendered") {
        return [];
      }

      return [notification];
    }),
  );

  const showLink = (name: string) =>
    html`<li>
      <a
        id="open-${name}"
        href="${getAddress(choice, { notification: name })}"
        ${name === choice.name ? html`aria-current="page"` : null}
        >${name.slice(name.indexOf(".") + 1)}
        ${broken.has(name) ? html`<span class="broken">broken</span>` : null}</a
      >
    </li>`;

  return html`<nav id="menu" class="menu" aria-label="Notifications" data-part>
    ${groupByFeature([...names]).map(
      ([feature, members]) =>
        html`<section>
          <h2>${feature}</h2>
          <ul>
            ${members.map(showLink)}
          </ul>
        </section>`,
    )}
  </nav>`;
};
