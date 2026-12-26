import { describeMoment } from "src/development/page/describeMoment";
import { html } from "src/development/page/html";
import type { Markup } from "src/development/page/Markup";

const showTime = (at: Date, before: Date, zone?: string) => {
  const { time, day, date } = describeMoment(at, zone);
  const isSameDay = date === describeMoment(before, zone).date;

  return html`<time datetime="${at.toISOString()}" title="${date}">
    ${time}${isSameDay ? null : html` <span>${day}</span>`}
  </time>`;
};

/** One moment on the line, or nothing if nobody knows it. It names its day when the one `before` it, closer to now, has another. */
export const showRow = (
  type: "waiting" | "sent" | "stopped" | "unknown" | "error",
  {
    id = null,
    at,
    before,
    zone,
  }: { id?: string | null; at: Date | null; before: Date; zone?: string },
  body: Markup,
) =>
  html`<li
    ${id === null ? null : html`id="${id}"`}
    class="row"
    data-type="${type}"
  >
    ${at === null ? html`<span></span>` : showTime(at, before, zone)}
    <span class="dot"></span>
    ${body}
  </li>`;
