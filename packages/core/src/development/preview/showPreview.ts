import { html } from "src/development/page/html";
import { showFrame } from "src/development/page/showFrame";
import { showChannel } from "src/development/preview/showChannel";
import { showChoices } from "src/development/preview/showChoices";
import { showMenu } from "src/development/preview/showMenu";
import { showWhatIf } from "src/development/preview/showWhatIf";
import type { Choice } from "src/development/preview/types/Choice";
import type { Listed } from "src/development/preview/types/Listed";
import type { Shown } from "src/development/preview/types/Shown";

type View = {
  choice: Choice;
  sent: Date;
  problem: string | null;
  shown: Shown[];
  shots: Listed[];
};

/** The page of `createPreview()`: one notification, laid out along the time at which each channel goes. */
export const showPreview = ({ choice, sent, problem, shown, shots }: View) => {
  const { zone } = choice.person.item;

  const getTime = ({ told }: Shown) => told?.at.getTime() ?? Infinity;

  const sorted = [...shown].sort((one, other) => getTime(one) - getTime(other));

  return showFrame({
    title: `${choice.name} in the preview`,
    body: html`<div class="preview">
      ${showMenu(choice, shots)}
      <main>
        ${showChoices(choice)} ${showWhatIf(choice)}
        <div id="channels" data-part>
          ${problem === null ? null : html`<p class="problem">${problem}</p>`}
          <ol>
            ${sorted.map((one) => showChannel(one, { sent, zone }))}
          </ol>
        </div>
      </main>
    </div>`,
  });
};
