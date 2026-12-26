import { html } from "src/development/page/html";
import type { Choice } from "src/development/preview/types/Choice";

/** The questions that change when it goes, and if it goes at all. */
export const showWhatIf = ({ name, person, occasion, clock, wants }: Choice) =>
  html`<form id="what-if" class="what-if" method="get" action="/" data-part>
    <input type="hidden" name="notification" value="${name}" />
    <input type="hidden" name="person" value="${person.index}" />
    <input type="hidden" name="example" value="${occasion.index}" />
    <input type="hidden" name="asked" value="1" />
    <label for="time">
      Sent at
      <input id="time" type="time" name="time" value="${clock}" required />
      in ${person.item.zone}
    </label>
    ${
      wants === null
        ? null
        : html`<fieldset>
            <legend>They want it by</legend>
            ${[...wants].map(
              ([channel, isWanted]) =>
                html`<label for="wants-${channel}">
                  <input
                    id="wants-${channel}"
                    type="checkbox"
                    name="wants"
                    value="${channel}"
                    ${isWanted ? html`checked` : null}
                  />
                  ${channel}
                </label>`,
            )}
          </fieldset>`
    }
    <button id="ask" class="fallback">Show</button>
  </form>`;
