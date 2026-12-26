import { html } from "src/development/page/html";
import { showLook } from "src/development/page/showLook";
import { showRow } from "src/development/page/showRow";
import { describeTold } from "src/development/preview/describeTold";
import type { Shown } from "src/development/preview/types/Shown";
import { getProblem } from "src/examples/getProblem";

const getType = (told: Shown["told"]) => {
  if (told === null) {
    return "unknown";
  }

  if (told.outcome.status === "submitted") {
    return "sent";
  }

  return "stopped";
};

/** One channel, at the time when it goes, with the words as they would look. */
export const showChannel = (
  { channel, shot, told }: Shown,
  { sent, zone }: { sent: Date; zone: string },
) => {
  const problem = getProblem(shot);
  const { result, reason } = describeTold({ told, shot }, { sent, zone });

  return showRow(
    getType(told),
    { id: `channel-${channel}`, at: told?.at ?? null, before: sent, zone },
    html`<section>
      <h2>${channel}</h2>
      <p class="about"><span class="result">${result}</span> ${reason}</p>
      ${problem === null ? null : html`<p class="problem">${problem}</p>`}
      ${shot.status === "failed" ? null : showLook(shot.content, { id: `text-${channel}`, hasSubject: true })}
    </section>`,
  );
};
