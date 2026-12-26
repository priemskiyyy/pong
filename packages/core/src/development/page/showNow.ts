import { describeDistance } from "src/development/page/describeDistance";
import { describeMoment } from "src/development/page/describeMoment";
import { html } from "src/development/page/html";
import type { Outbox } from "src/development/types/Outbox";
import { MINUTE } from "src/engine/time/MINUTE";

const describeClock = (ahead: number) => {
  if (ahead < MINUTE) {
    return "Nothing leaves this computer.";
  }

  return `${describeDistance(ahead)} ahead of your computer.`;
};

/** The line between what waits and what happened. */
export const showNow = ({
  now,
  ahead,
  waiting,
}: Pick<Outbox, "now" | "ahead" | "waiting">) => {
  const { time, date } = describeMoment(now);

  return html`<section id="now" class="now" data-part>
    <div class="clock">
      <h1>${time}</h1>
      <p>${date}. ${describeClock(ahead)}</p>
    </div>
    <form method="post" action="/skip">
      <div class="buttons">
        <button
          id="skip-next"
          class="main"
          name="by"
          value="next"
          ${waiting.length === 0 ? html`disabled` : null}
        >
          Go to the next one
        </button>
        <button id="skip-minutes" name="by" value="10m">+10 minutes</button>
        <button id="skip-hour" name="by" value="1h">+1 hour</button>
        <button id="skip-day" name="by" value="1d">+1 day</button>
      </div>
    </form>
  </section>`;
};
