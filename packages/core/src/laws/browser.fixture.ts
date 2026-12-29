import { JSDOM } from "jsdom";
import { ask } from "src/laws/page.fixture";
import { waitFor } from "src/laws/waitFor.fixture";
import { expect } from "vitest";

/** The page as a browser has it, with its own script running. */
export const openBrowser = async (port: number, path = "/") => {
  const url = `http://127.0.0.1:${port}`;

  const [page, script] = await Promise.all([
    ask(port, path),
    ask(port, "/page.js"),
  ]);

  const { window } = new JSDOM(page.text, {
    url: `${url}${path}`,
    runScripts: "outside-only",
    // Without it the page counts as hidden and waits.
    pretendToBeVisual: true,
  });

  const { document } = window;

  window.fetch = (input, { method = "GET", body = null } = {}) =>
    fetch(new URL(`${input instanceof Request ? input.url : input}`, url), {
      method,
      body: body === null ? null : `${body}`,
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        origin: url,
      },
    });

  window.eval(script.text);

  const read = (selector: string) =>
    document.querySelector(selector)?.textContent.replaceAll(/\s+/g, " ") ?? "";

  const find = (selector: string) => {
    const found = document.querySelector<HTMLElement>(selector);

    if (found === null) {
      throw new Error(`There is no ${selector}`);
    }

    return found;
  };

  return {
    window,
    document,
    read,
    /** Until these words stand there. */
    waitFor: (selector: string, words: string | RegExp) =>
      waitFor(() => expect(read(selector)).toMatch(words)),
    press: (selector: string) => {
      const button = find(selector);

      button.focus();
      button.click();
    },
    /** Somebody writes into a field, and the browser says that it changed. */
    fill: (selector: string, value: string) => {
      const field = find(selector);

      if (!(field instanceof window.HTMLInputElement)) {
        throw new Error(`${selector} is no field`);
      }

      field.focus();
      field.value = value;
      field.dispatchEvent(new window.Event("change", { bubbles: true }));
    },
  };
};
