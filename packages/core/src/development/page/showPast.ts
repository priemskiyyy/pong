import { describeHold } from "src/development/page/describeHold";
import { describeOutcome } from "src/development/page/describeOutcome";
import { describePerson } from "src/development/page/describePerson";
import { getWords } from "src/development/page/getWords";
import { html } from "src/development/page/html";
import { showRow } from "src/development/page/showRow";
import type { Outbox } from "src/development/types/Outbox";

const MAX = 100;

const describeAbout = ({
  channel,
  to,
}: Pick<Outbox["sent"][number], "channel" | "to">) =>
  `${channel} to ${describePerson(to)}`;

const showSent = (
  sent: Outbox["sent"][number],
  { before, open }: { before: Date; open: string | null },
) => {
  const { id, at, notification, letter, held } = sent;

  if (letter === null) {
    return showRow(
      "sent",
      { at, before },
      html`<div>
        <p class="what">
          ${sent.to === null ? "What it said is forgotten, too" : "Sent before this page was open"}
        </p>
        <p class="about">
          ${describeAbout(sent)}, <code>${notification}</code>
        </p>
      </div>`,
    );
  }

  const { headline, rest } = getWords(letter.content);

  return showRow(
    "sent",
    { at, before },
    html`<a
      id="${`open-${id}`}"
      href="${`/?open=${encodeURIComponent(id)}`}"
      ${id === open ? html`aria-current="true"` : null}
    >
      <p class="what">${headline} <span>${rest}</span></p>
      <p class="about">
        ${describeAbout(sent)},
        <code>${notification}</code>${describeHold(held)}
      </p>
    </a>`,
  );
};

const getMark = ({ outcome }: Outbox["stopped"][number]) => {
  if (outcome.status === "indeterminate") {
    return "unknown";
  }

  return "stopped";
};

const showStopped = (stopped: Outbox["stopped"][number], before: Date) =>
  showRow(
    getMark(stopped),
    { at: stopped.at, before },
    html`<div>
      <p class="what">${describeOutcome(stopped.outcome)}</p>
      <p class="about">
        ${describeAbout(stopped)},
        <code>${stopped.notification}</code>${describeHold(stopped.held)}
      </p>
    </div>`,
  );

const showError = (error: Outbox["errors"][number], before: Date) =>
  showRow(
    "error",
    { at: error.at, before },
    html`<div>
      <p class="what">${error.error}</p>
      <p class="about">
        ${describeAbout(error)}, <code>${error.notification}</code>
      </p>
    </div>`,
  );

/** What happened, the newest first. */
export const showPast = (
  { now, sent, stopped, errors }: Outbox,
  open: string | null,
) => {
  const rows = [
    ...errors.map((error) => ({
      at: error.at,
      show: (before: Date) => showError(error, before),
    })),
    ...stopped.map((one) => ({
      at: one.at,
      show: (before: Date) => showStopped(one, before),
    })),
    ...sent.map((one) => ({
      at: one.at,
      show: (before: Date) => showSent(one, { before, open }),
    })),
  ].sort((one, other) => other.at.getTime() - one.at.getTime());

  const rest = rows.length - MAX;

  return html`<div id="past" data-part>
    <ol aria-label="What happened">
      ${rows.slice(0, MAX).map(({ show }, index) => show(rows[index - 1]?.at ?? now))}
    </ol>
    ${
      rest > 0
        ? html`<p class="more">
            ${rest} more before these.
            <a href="/outbox.json">See them as data</a>
          </p>`
        : null
    }
  </div>`;
};
