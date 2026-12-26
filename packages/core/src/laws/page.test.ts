import { openBrowser } from "src/laws/browser.fixture";
import { none } from "src/laws/people.fixture";
import { rehearse } from "src/laws/rehearsing.fixture";
import { afterEach, expect, test, vi } from "vitest";

const bob = { id: "bob" };
const closing: (() => Promise<void>)[] = [];

/** The page as a browser has it, with its own script running. */
const open = async (path = "/") => {
  const app = await rehearse();
  const { port, started } = app;

  if (started.status === "failed") {
    throw started.error;
  }

  const { window, ...browser } = await openBrowser(port, path);

  closing.push(async () => {
    window.close();
    await started.stop();
  });

  return { ...app, ...browser, stop: started.stop };
};

afterEach(async () => {
  await Promise.all(closing.splice(0).map((close) => close()));
});

test("what was sent shows up by itself", async () => {
  const { notify, read, waitFor } = await open();

  expect(read("#letter h2")).toBe("Nothing was sent yet");

  await notify.a.welcome({ to: bob, title: "Hello Bob" }, none);
  await waitFor("#letter h2", "Hello Bob");

  expect(read("#past")).toContain("email to user bob, a.welcome");
  expect(read("#letter .facts")).toContain("user bob, bob@example.com");
});

test("a jump of the clock keeps the focus on its button, also when there is nothing left to press it for", async () => {
  const { notify, document, press, read, waitFor } = await open();

  await notify.a.reminder({ to: bob, title: "Hello" }, none);
  await waitFor("#future", "email to user bob");
  press("#skip-minutes");
  await waitFor("#now", "10 minutes ahead");

  expect(document.activeElement?.id).toBe("skip-minutes");
  expect(read("#future")).toContain("in 50 minutes");

  press("#skip-next");
  await waitFor("#now", "1 hour ahead");
  await waitFor("#past", "email to user bob");

  expect(document.querySelector("#skip-next:disabled")).not.toBeNull();
  expect(read("#future")).toContain("Nothing waits.");
  expect(document.activeElement?.id).toBe("skip-minutes");
});

test("a choice and an open part survive the next change", async () => {
  const { notify, document, press, read, waitFor } = await open();

  const choose = (how: string) => {
    const select = document.querySelector<HTMLSelectElement>("#how");

    if (select === null) {
      throw new Error("The page has changed");
    }

    select.value = how;
  };

  const getChoice = () =>
    document.querySelector<HTMLSelectElement>("#how")?.value;

  await notify.a.welcome({ to: bob, title: "Hello Bob" }, none);
  await waitFor("#letter h2", "Hello Bob");
  press("#past a");
  document.querySelector("#data")?.setAttribute("open", "");
  choose("timeout");
  press("#fail");
  await waitFor("#failing", "The next email gets no answer");

  expect(getChoice()).toBe("timeout");

  choose("busy");
  await notify.a.welcome({ to: bob, title: "Unlucky" }, none);
  await waitFor("#past", "Nobody knows if it arrived");
  await vi.waitFor(() => expect(read("#failing p")).toBe(""));

  expect(getChoice()).toBe("busy");
  expect(document.querySelector("#data")?.hasAttribute("open")).toBe(true);
});

test("somebody who reads a letter keeps it while others come in", async () => {
  const { notify, document, press, read, waitFor } = await open();

  await notify.a.welcome({ to: bob, title: "First" }, none);
  await waitFor("#letter h2", "First");
  press("#past a");
  await notify.a.welcome({ to: bob, title: "Second" }, none);
  await waitFor("#past", "Second");

  expect(read("#letter h2")).toBe("First");
  expect(document.location.search).toContain("?open=");
});

test("the page says when the app has stopped, and when something did not work", async () => {
  const { document, press, read, stop, waitFor } = await open();
  const minutes = document.querySelector("#skip-minutes");

  minutes?.setAttribute("value", "soon");
  press("#skip-minutes");
  await waitFor("#status", /That did not work: .+/);
  await stop();
  await waitFor("#status", "Your app has stopped");

  expect(read("#status")).toContain("Your app has stopped");
});
