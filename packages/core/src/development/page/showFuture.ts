import { describeDistance } from "src/development/page/describeDistance";
import { describeHold } from "src/development/page/describeHold";
import { describeMoment } from "src/development/page/describeMoment";
import { describePerson } from "src/development/page/describePerson";
import { html } from "src/development/page/html";
import { showRow } from "src/development/page/showRow";
import type { Outbox } from "src/development/types/Outbox";
import { assertUnreachable } from "src/engine/values/assertUnreachable";

type Waiting = Outbox["waiting"][number];

/** Nobody walks to more than these, one after the other. */
const MAX = 30;

const describeWait = ({ until, unless, ...waiting }: Waiting, now: Date) => {
  const distance = until.getTime() - now.getTime();

  if (waiting.for === "channel") {
    return `only if ${unless} does not reach them`;
  }

  if (waiting.for === "line") {
    return "waits for its turn";
  }

  if (waiting.for === "time" && distance <= 0) {
    return "any moment";
  }

  if (waiting.for === "time") {
    return `in ${describeDistance(distance)}`;
  }

  return assertUnreachable(waiting.for);
};

const showWaiting = (
  waiting: Waiting,
  { now, before }: { now: Date; before: Date },
) => {
  const { channel, notification, to, until, held } = waiting;
  const { time } = describeMoment(until);
  const what = `${channel} to ${describePerson(to)}`;

  return showRow(
    "waiting",
    { at: until, before },
    html`<div class="go">
      <div>
        <p class="what">${what}</p>
        <p class="about">
          <code>${notification}</code>
          ${describeWait(waiting, now)}${describeHold(held)}
        </p>
      </div>
      <form method="post" action="/skip">
        <button
          name="to"
          value="${until.toISOString()}"
          aria-label="${`Go to ${time}, ${what}`}"
        >
          Go to ${time}
        </button>
      </form>
    </div>`,
  );
};

/** What waits. The page shows it upside down, so that the next one is closest to now. */
export const showFuture = ({
  waiting,
  now,
}: Pick<Outbox, "waiting" | "now">) => {
  const rest = waiting.length - MAX;

  if (waiting.length === 0) {
    return html`<div id="future" class="future" data-part>
      <p class="more">Nothing waits.</p>
    </div>`;
  }

  return html`<div id="future" class="future" data-part>
    <ol aria-label="What waits, the next one first">
      ${waiting
        .slice(0, MAX)
        .map((one, index) =>
          showWaiting(one, { now, before: waiting[index - 1]?.until ?? now }),
        )}
      ${rest > 0 ? html`<li class="more">${rest} more wait after these.</li>` : null}
    </ol>
  </div>`;
};
