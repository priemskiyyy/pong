import { html } from "src/development/page/html";
import { TROUBLES } from "src/development/TROUBLES";
import type { Outbox } from "src/development/types/Outbox";

const showOption = (
  { value, words }: { value: string; words: string },
  chosen: string | undefined,
) =>
  html`<option value="${value}" ${value === chosen ? html`selected` : null}>
    ${words}
  </option>`;

/** On a normal day nothing fails here, and then nobody sees what the app does about it. */
export const showFailing = (failing: Outbox["failing"], channels: string[]) => {
  const last = failing.at(-1);

  return html`<section id="failing" class="trouble" data-part>
    <form method="post" action="/fail">
      <div class="fields">
        <label for="channel">The next</label>
        <select id="channel" name="channel">
          ${channels.map((name) =>
            showOption({ value: name, words: name }, last?.channel),
          )}
        </select>
        <select id="how" name="how" aria-label="What happens to it">
          ${Object.entries(TROUBLES).map(([value, words]) =>
            showOption({ value, words }, last?.how),
          )}
        </select>
        <button id="fail">Let it fail</button>
      </div>
    </form>
    ${failing.map(
      ({ channel, how }) => html`<p>The next ${channel} ${TROUBLES[how]}.</p>`,
    )}
  </section>`;
};
