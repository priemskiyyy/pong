import { describeAddress } from "src/development/page/describeAddress";
import { describeMoment } from "src/development/page/describeMoment";
import { describePerson } from "src/development/page/describePerson";
import { getWords } from "src/development/page/getWords";
import { html } from "src/development/page/html";
import { showLook } from "src/development/page/showLook";
import type { Outbox } from "src/development/types/Outbox";

const describeReceiver = (
  to: Outbox["sent"][number]["to"],
  address: unknown,
) => {
  const person = describePerson(to);

  if (address === to?.id) {
    return person;
  }

  return `${person}, ${describeAddress(address)}`;
};

export const showLetter = (found: Outbox["sent"][number] | null) => {
  if (found === null || found.letter === null) {
    return html`<section id="letter" class="letter" data-part>
      <h2>Nothing was sent yet</h2>
      <p class="about">
        Do something in your app that sends a notification. It shows up here by
        itself.
      </p>
    </section>`;
  }

  const { at, channel, notification, to, letter, data } = found;
  const { time, date } = describeMoment(at);

  return html`<section id="letter" class="letter" data-part>
    <h2>${getWords(letter.content).headline}</h2>
    <dl class="facts">
      <dt>To</dt>
      <dd>${describeReceiver(to, letter.address)}</dd>
      <dt>Sent</dt>
      <dd>${date}, ${time}, by ${channel}</dd>
      <dt>From</dt>
      <dd><code>${notification}</code></dd>
    </dl>
    ${showLook(letter.content, { id: "text", hasSubject: false })}
    <details id="data">
      <summary>What your app sent</summary>
      <pre>${JSON.stringify(data, null, 2)}</pre>
    </details>
  </section>`;
};
