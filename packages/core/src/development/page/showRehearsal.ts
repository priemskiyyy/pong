import { findOpen } from "src/development/page/findOpen";
import { html } from "src/development/page/html";
import { showFailing } from "src/development/page/showFailing";
import { showFrame } from "src/development/page/showFrame";
import { showFuture } from "src/development/page/showFuture";
import { showLetter } from "src/development/page/showLetter";
import { showNow } from "src/development/page/showNow";
import { showPast } from "src/development/page/showPast";
import type { Outbox } from "src/development/types/Outbox";

/** The page of `development()`: what waits above the line, what happened below it, and one letter as it would look. */
export const showRehearsal = (
  outbox: Outbox,
  { open, channels }: { open: string | null; channels: string[] },
) => {
  const letter = findOpen(outbox.sent, open);

  return showFrame({
    title: "Pong in development",
    body: html`<main class="page">
      ${showLetter(letter)}
      <div class="time">
        ${showFuture(outbox)} ${showNow(outbox)}
        ${showFailing(outbox.failing, channels)}
        ${showPast(outbox, letter?.id ?? null)}
      </div>
    </main>`,
  });
};
