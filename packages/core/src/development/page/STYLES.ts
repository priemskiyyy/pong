import { Markup } from "src/development/page/Markup";

/** The colors and sizes of the family's other developer tools, with an accent of its own. */
export const STYLES = new Markup(`
:root {
  color-scheme: light dark;
  --ground: light-dark(#ffffff, #0e1218); --raised: light-dark(#f5f7fa, #141a23); --hover: light-dark(#eceff4, #1a212c);
  --hairline: light-dark(#dde3ec, #252d3a); --edge: light-dark(#828d9f, #647086);
  --ink: light-dark(#1a2230, #e6ebf2); --soft: light-dark(#5a6579, #a3aec0);
  --accent: light-dark(#0f766e, #2dd4bf); --on-accent: light-dark(#ffffff, #06211e); --bad: light-dark(#c81e1e, #ff8f9c);
  --mono: 0.875rem/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font: 0.875rem/1.5 ui-sans-serif, system-ui, -apple-system, sans-serif;
}
*, *::before, *::after { box-sizing: border-box; }
body { margin: 0; min-height: 100dvh; background: var(--ground); color: var(--ink); }
h1, h2, h3, p, dl, dd, ol, ul { margin: 0; padding: 0; }
ol, ul { list-style: none; }
a { color: inherit; }
button, select, input[type="time"] { font: inherit; color: inherit; min-height: 2.25rem; border: 1px solid var(--edge); border-radius: 8px; background: var(--ground); padding: 0 0.75rem; }
button { cursor: pointer; }
button:disabled { opacity: 0.55; cursor: default; }
button:hover { background: var(--hover); }
button.main { border-color: var(--accent); background: var(--accent); color: var(--on-accent); font-weight: 500; }
button.main:hover { background: color-mix(in srgb, var(--accent) 88%, var(--ink)); }
:is(a, button, select, input, summary, iframe):focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
form { display: contents; }
[aria-busy="true"] button { opacity: 0.55; cursor: progress; transition: opacity 0s 150ms; }
code { font: var(--mono); }
#status { position: sticky; top: 0; z-index: 1; padding: 0.5rem 1rem; background: var(--bad); color: var(--ground); }
#status:empty { padding: 0; }

.page { display: grid; grid-template-columns: minmax(0, 1fr); }
.time { padding: 1rem 1rem 2rem; }
.letter { padding: 1rem; border-bottom: 1px solid var(--hairline); }

.row, .now { display: grid; grid-template-columns: 3rem 1rem minmax(0, 1fr); column-gap: 0.5rem; position: relative; }
.row time { font-variant-numeric: tabular-nums; color: var(--soft); text-align: right; }
.row time span { display: block; white-space: nowrap; }
.row::before { content: ""; position: absolute; left: calc(4rem - 0.5px); top: 0; bottom: 0; width: 1px; background: var(--hairline); }
.row { padding: 0.5rem 0; }
.row .dot { position: relative; width: 9px; height: 9px; margin: 0.35rem auto 0; border-radius: 50%; border: 1.5px solid var(--ink); background: var(--ink); }
.row[data-type="waiting"] .dot { border-color: var(--edge); background: var(--ground); }
.row[data-type="stopped"] .dot { border-color: var(--edge); background: var(--edge); }
.row[data-type="unknown"] .dot { border-color: var(--bad); background: linear-gradient(90deg, var(--bad) 50%, var(--ground) 50%); }
.row[data-type="error"] .dot { border-color: var(--bad); background: var(--bad); }
.row p { overflow-wrap: anywhere; }
.what { font-weight: 500; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.row[data-type="unknown"] .what, .row[data-type="stopped"] .what, .row[data-type="waiting"] .what { font-weight: 400; display: block; }
.row[data-type="error"] .what { color: var(--bad); display: block; }
.about { color: var(--soft); }
.row a { display: block; text-decoration: none; margin: -0.375rem -0.5rem; padding: 0.375rem 0.5rem; border-radius: 8px; }
.row a:hover { background: var(--hover); }
.row a[aria-current="true"] { background: color-mix(in srgb, var(--accent) 12%, transparent); }
.row .go { display: flex; flex-wrap: wrap; align-items: start; justify-content: space-between; gap: 0.25rem 0.75rem; }
.what span { font-weight: 400; color: var(--soft); }
.more { padding: 0.5rem 0 0.5rem 5rem; color: var(--soft); }
.future { height: 12.5rem; display: flex; flex-direction: column-reverse; overflow-y: auto; }
.future ol { display: flex; flex-direction: column-reverse; }

.now { padding: 1rem 0 0.75rem; align-items: start; }
.now::before { content: ""; position: absolute; left: 0; right: 0; top: 0.75rem; height: 2px; background: var(--accent); }
.now .clock { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 0.75rem; padding-top: 0.5rem; }
.now h1 { font-size: 1.5rem; line-height: 1.25; font-weight: 600; letter-spacing: -0.01em; font-variant-numeric: tabular-nums; }
.now .clock p { color: var(--soft); }
.buttons { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; padding-top: 0.75rem; }

.letter h2 { font-size: 1.125rem; line-height: 1.375; font-weight: 600; overflow-wrap: anywhere; }
.facts { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0.125rem 0.75rem; padding: 0.5rem 0 1rem; }
.facts dt { color: var(--soft); }
.facts dd { overflow-wrap: anywhere; }
iframe { display: block; width: 100%; height: 17.5rem; resize: vertical; border: 1px solid var(--hairline); border-radius: 8px; background: #ffffff; color-scheme: light; }
.phone { padding: 2rem 1rem; border-radius: 12px; background: var(--raised); display: grid; justify-items: center; }
.card, .bubble { width: min(100%, 22.5rem); padding: 0.75rem 1rem; background: var(--ground); border: 1px solid var(--hairline); border-radius: 16px; overflow-wrap: anywhere; white-space: pre-line; }
.card b { display: block; font-weight: 600; }
.bubble { border-bottom-left-radius: 4px; }
details { padding-top: 0.75rem; }
summary { cursor: pointer; color: var(--soft); min-height: 1.75rem; width: fit-content; }
pre { font: var(--mono); margin: 0.5rem 0 0; padding: 0.75rem 1rem; background: var(--raised); border-radius: 8px; overflow: auto; max-height: 24rem; white-space: pre-wrap; overflow-wrap: anywhere; }
.files { padding-top: 0.5rem; color: var(--soft); }

.trouble { padding: 0 0 1rem; margin-bottom: 0.5rem; border-bottom: 1px solid var(--hairline); }
.trouble .fields { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.trouble p { padding-top: 0.5rem; }
select { padding-right: 0.25rem; max-width: 100%; }
#how { flex: 1 1 8rem; min-width: 0; }

[data-script] .fallback { display: none; }
.preview { display: grid; grid-template-columns: minmax(0, 1fr); }
.preview main { padding: 1rem 1rem 2rem; }
.menu { display: flex; flex-wrap: wrap; gap: 0.5rem 2rem; padding: 0.75rem 0.5rem; border-bottom: 1px solid var(--hairline); }
.menu section { flex: 0 1 auto; min-width: 0; }
.menu ul { display: flex; flex-wrap: wrap; }
.menu h2 { padding: 0 0.5rem; font-size: inherit; font-weight: 400; color: var(--soft); }
.menu a { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; min-height: 2.25rem; padding: 0 0.5rem; border-radius: 8px; text-decoration: none; overflow-wrap: anywhere; }
.menu a:hover, .tabs a:hover { background: var(--hover); }
.menu [aria-current], .tabs [aria-current] { background: color-mix(in srgb, var(--accent) 12%, transparent); font-weight: 500; }
.broken, .problem { color: var(--bad); }
.preview h1 { font-size: 1.5rem; line-height: 1.25; font-weight: 600; letter-spacing: -0.01em; overflow-wrap: anywhere; padding-bottom: 0.5rem; }
.tabs { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem; padding-top: 0.25rem; }
.tabs span { min-width: 4.75rem; color: var(--soft); }
.tabs a { display: grid; align-items: center; min-height: 2.25rem; padding: 0 0.75rem; border-radius: 8px; text-decoration: none; }
.what-if { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 2rem; margin: 0.75rem 0 1rem; padding: 0.75rem 0; border-block: 1px solid var(--hairline); }
.what-if fieldset { display: flex; flex-wrap: wrap; align-items: center; gap: 0 1rem; margin: 0; padding: 0; border: 0; }
.what-if legend { float: left; padding: 0; color: var(--soft); }
.what-if fieldset label { display: flex; align-items: center; gap: 0.375rem; min-height: 2.25rem; cursor: pointer; }
input[type="checkbox"] { width: 1rem; height: 1rem; margin: 0; accent-color: var(--accent); }
.row h2 { font-size: inherit; font-weight: 500; }
.mail h3 { font-size: inherit; font-weight: 600; padding: 0.5rem; overflow-wrap: anywhere; border: 1px solid var(--hairline); border-bottom: 0; border-radius: 8px 8px 0 0; }
.mail h3 + iframe { border-radius: 0 0 8px 8px; }
.item { padding: 0.75rem 1rem; border: 1px solid var(--hairline); border-radius: 8px; overflow-wrap: anywhere; }
.item .words { white-space: pre-line; }
.item b { display: block; font-weight: 600; }
.item .files { padding: 0; }
.preview .about { padding-bottom: 0.5rem; }
.result { color: var(--ink); }
.about { text-wrap: pretty; }
.preview .phone { padding: 1rem; }
.problem { padding-bottom: 0.5rem; overflow-wrap: anywhere; }

@media (min-width: 60rem) {
  .preview { grid-template-columns: 15rem minmax(0, 1fr); height: 100dvh; }
  .preview main { overflow: auto; padding: 1.5rem 2rem 2rem; }
  .preview main > * { max-width: 52rem; margin-inline: auto; }
  .menu { display: block; overflow: auto; padding: 1.25rem 0.75rem; border-bottom: 0; border-right: 1px solid var(--hairline); }
  .menu ul { display: block; }
  .menu section + section { padding-top: 0.75rem; }
  body { height: 100dvh; }
  .page { grid-template-columns: minmax(24rem, 35rem) minmax(0, 1fr); height: 100dvh; }
  .time { grid-column: 1; grid-row: 1; overflow: auto; border-right: 1px solid var(--hairline); }
  .letter { grid-column: 2; grid-row: 1; overflow: auto; border-bottom: 0; padding: 1.5rem 2rem 2rem; }
  .letter iframe { height: min(70dvh, 44rem); }
  .letter > * { max-width: 48rem; margin-inline: auto; }
}
@media (max-width: 40rem) { select, input[type="time"] { font-size: 16px; } }
@media (prefers-reduced-motion: no-preference) {
  button, .row a { transition: background 120ms; }
}
`);
