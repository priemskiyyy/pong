import { html } from "src/development/page/html";

type Tab = { id: string; words: string; address: string; isOpen: boolean };

/** One of a few, each with an address of its own. */
export const showTabs = (label: string, tabs: Tab[]) =>
  html`<div class="tabs" role="group" aria-label="${label}">
    <span aria-hidden="true">${label}</span>
    ${tabs.map(
      ({ id, words, address, isOpen }) =>
        html`<a
          id="${id}"
          href="${address}"
          ${isOpen ? html`aria-current="true"` : null}
          >${words}</a
        >`,
    )}
  </div>`;
