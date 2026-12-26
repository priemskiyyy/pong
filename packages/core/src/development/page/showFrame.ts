import { html } from "src/development/page/html";
import type { Markup } from "src/development/page/Markup";
import { STYLES } from "src/development/page/STYLES";

/** A whole page, whatever is on it. */
export const showFrame = ({ title, body }: { title: string; body: Markup }) =>
  html`<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>${title}</title>
        <style>
          ${STYLES}
        </style>
        <script src="/page.js" defer></script>
      </head>
      <body>
        <p id="status" role="status"></p>
        ${body}
      </body>
    </html>`;
