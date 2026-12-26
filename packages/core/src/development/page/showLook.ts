import { getLook } from "src/development/page/getLook";
import { html } from "src/development/page/html";
import { assertUnreachable } from "src/engine/values/assertUnreachable";

const showText = (text: string | null, id: string) => {
  if (text === null) {
    return null;
  }

  return html`<details id="${id}">
    <summary>As plain text</summary>
    <pre>${text}</pre>
  </details>`;
};

type Options = {
  /** For the part that opens. */
  id: string;
  /** Without it, whoever shows the look has the subject somewhere else. */
  hasSubject: boolean;
};

/** A letter as the person would see it. The frame around an email runs no script, and its links open in a tab of their own. */
export const showLook = (content: unknown, { id, hasSubject }: Options) => {
  const look = getLook(content);

  if (look.type === "email") {
    const { subject, html: body, text, files } = look;

    if (body === null) {
      return html`<pre>${text ?? ""}</pre>`;
    }

    return html`<div class="mail">
        ${hasSubject ? html`<h3>${subject}</h3>` : null}
        <iframe
          sandbox="allow-popups allow-popups-to-escape-sandbox"
          title="${subject}"
          srcdoc="${`<base target="_blank">${body}`}"
        ></iframe>
      </div>
      ${files.map((name) => html`<p class="files">With ${name}</p>`)}
      ${showText(text, id)}`;
  }

  if (look.type === "card") {
    const { title, text, link } = look;

    // Only what stays in a list brings its link along.
    if (link !== null) {
      return html`<div class="item">
        <b>${title}</b>
        <p class="words">${text}</p>
        <p class="files">Opens ${link}</p>
      </div>`;
    }

    return html`<div class="phone">
      <div class="card"><b>${title}</b>${text}</div>
    </div>`;
  }

  if (look.type === "text") {
    return html`<div class="phone">
      <div class="bubble">${look.text}</div>
    </div>`;
  }

  if (look.type === "data") {
    return html`<pre>${JSON.stringify(content, null, 2)}</pre>`;
  }

  return assertUnreachable(look);
};
