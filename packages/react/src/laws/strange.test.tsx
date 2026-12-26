import { createElement, StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { openPhone } from "src/laws/phone.fixture";
import { Copy } from "src/remote/Copy";
import { expect, test, vi } from "vitest";

// Without a document, as on a server and in React Native.

test("on the server it is loading, and asks nobody", () => {
  const { useInbox, useSettings, asked } = openPhone();
  const Screen = () => `${useInbox().status}, ${useSettings().status}`;

  expect(
    renderToString(createElement(StrictMode, null, createElement(Screen))),
  ).toBe("loading, loading");
  expect(asked).toEqual([]);
});

test("a phone has no document, and a screen there works all the same", async () => {
  expect(typeof document).toBe("undefined");

  let last = 0;
  const seen: string[] = [];

  const copy = new Copy<number, string>({
    ask: async () => {
      last += 1;

      return last;
    },
    join: (_known, answer) => answer,
    show: (state) => `${state.status} ${last}`,
  });

  const stop = copy.subscribe(() => seen.push(copy.getView()));

  await vi.waitFor(() => expect(copy.getView()).toBe("ready 1"));
  copy.refresh();
  await vi.waitFor(() => expect(copy.getView()).toBe("ready 2"));
  stop();
  await Promise.resolve();

  expect(seen).toEqual(["ready 1", "ready 2"]);
  expect(copy.getView()).toBe("loading 2");
});
