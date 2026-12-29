import { networkInterfaces } from "node:os";
import { memory } from "src/index";
import { ask, press, readOutbox } from "src/laws/page.fixture";
import { none } from "src/laws/people.fixture";
import { rehearse } from "src/laws/rehearsing.fixture";
import { afterEach, expect, test, vi } from "vitest";

const HOUR = 3_600_000;
const bob = { id: "bob" };
const running: (() => Promise<void>)[] = [];

const start = async (options?: Parameters<typeof rehearse>[0]) => {
  const app = await rehearse(options);

  if (app.started.status === "failed") {
    throw app.started.error;
  }

  running.push(app.started.stop);

  return app;
};

/** Once this many were sent. */
const waitForSent = (port: number, count: number) =>
  vi.waitFor(
    async () => {
      const outbox = await readOutbox(port);

      expect(outbox.sent).toHaveLength(count);

      return outbox;
    },
    { timeout: 5_000 },
  );

afterEach(async () => {
  await Promise.all(running.splice(0).map((stop) => stop()));
});

test("development() shows what would have been sent, and no provider hears of it", async () => {
  const { notify, port, provider } = await start();

  await notify.a.welcome({ to: bob, title: "Hello Bob" }, none);

  const { sent } = await waitForSent(port, 1);
  const { status, text } = await ask(port, "/");

  expect(sent).toMatchObject([
    {
      channel: "email",
      notification: "a.welcome",
      to: { who: "user", id: "bob" },
      letter: {
        address: "bob@example.com",
        content: { subject: "Hello Bob", html: "<p>Hi</p>" },
      },
      data: [{ title: "Hello Bob" }],
    },
  ]);
  expect(status).toBe(200);
  expect(text).toContain("Hello Bob");
  expect(provider).not.toHaveBeenCalled();
});

test("nobody but this computer reaches the page", async () => {
  const { port } = await start();

  const seenByOthers = Object.values(networkInterfaces())
    .flatMap((addresses) => addresses ?? [])
    .flatMap(({ address, family, internal }) => {
      if (family !== "IPv4" || internal) {
        return [];
      }

      return [address];
    });

  // A page that listens on every address of this computer also answers there.
  for (const host of ["::1", ...seenByOthers]) {
    await expect(ask(port, "/", { host })).rejects.toThrow();
  }

  expect(await ask(port, "/")).toMatchObject({ status: 200 });
});

test("another site can neither press a button of the page nor read it", async () => {
  const { notify, port } = await start();

  await notify.a.reminder({ to: bob, title: "Hello" }, none);
  await waitForSent(port, 1);

  const foreign: { [header: string]: string }[] = [
    { origin: "https://evil.example" },
    // A frame without an origin, such as the one around an email.
    { origin: "null" },
    { origin: `http://localhost:${port + 1}` },
    // A name that somebody else let point to this computer.
    { host: `evil.example:${port}`, origin: `http://evil.example:${port}` },
    { host: `evil.example:${port}` },
  ];

  for (const headers of foreign) {
    expect(await press(port, "/skip", "by=2h", headers)).toMatchObject({
      status: 403,
    });
  }

  expect(
    await ask(port, "/outbox.json", { headers: { host: "evil.example" } }),
  ).toMatchObject({ status: 403 });
  expect((await readOutbox(port)).sent).toHaveLength(1);

  const own = { host: `localhost:${port}`, origin: `http://localhost:${port}` };

  expect(await press(port, "/skip", "by=2h", own)).toMatchObject({
    status: 303,
  });
  expect((await readOutbox(port)).sent).toHaveLength(2);
});

test("one leaves while the page reads what waits: it was sent, and does not wait as well", async () => {
  const inside = memory()["~pong"];

  let leave = () => {};

  let afterLook = async () => {};

  const gate = new Promise<void>((resolve) => {
    leave = resolve;
  });

  const store: ReturnType<typeof memory> = {
    "~pong": {
      ...inside,
      transaction: async (run) => {
        let isPage = false;

        const result = await inside.transaction((transaction) =>
          run({
            ...transaction,
            messages: {
              ...transaction.messages,
              unfinished: (which) => {
                isPage = true;

                return transaction.messages.unfinished(which);
              },
            },
          }),
        );

        if (isPage) {
          await afterLook();
        }

        return result;
      },
    },
  };

  const { notify, port } = await start({ store, load: () => gate });

  // The first look has read the store, and only then the push leaves.
  afterLook = async () => {
    afterLook = async () => {};

    leave();
    await waitForSent(port, 1);
  };

  await notify.a.reminder({ to: bob, title: "Hello" }, none);

  const { sent, waiting } = await readOutbox(port);

  expect(sent.map(({ channel }) => channel)).toEqual(["push"]);
  expect(waiting.map(({ channel }) => channel)).toEqual(["email"]);
});

test("skipping three days sends everything on the way at its own time", async () => {
  const { notify, port } = await start();

  await notify.a.reminder({ to: bob, title: "Hello" }, none);

  const { waiting } = await waitForSent(port, 1);

  expect(waiting).toMatchObject([
    { channel: "email", notification: "a.reminder", for: "time" },
  ]);

  await press(port, "/skip", "by=3d");

  const { sent, stopped } = await readOutbox(port);
  const [email, push] = sent;

  // After a day it would be too late for it.
  expect(stopped).toEqual([]);
  expect(email?.channel).toBe("email");
  expect(
    Date.parse(`${email?.at}`) - Date.parse(`${push?.at}`),
  ).toBeGreaterThan(HOUR - 5_000);
  expect(Date.parse(`${email?.at}`) - Date.parse(`${push?.at}`)).toBeLessThan(
    HOUR + 5_000,
  );
});

test("skipping to the next thing goes there and no further", async () => {
  const { notify, port } = await start();

  await notify.a.reminder({ to: bob, title: "Hello" }, none);
  await waitForSent(port, 1);
  await press(port, "/skip", "by=next");

  const { sent, waiting } = await readOutbox(port);

  expect(sent).toHaveLength(2);
  expect(waiting).toEqual([]);

  // There is nothing next, and time does not jump anywhere.
  expect(await press(port, "/skip", "by=next")).toMatchObject({ status: 303 });
});

test("what makes no sense is refused with a sentence, and the page goes on", async () => {
  const { port } = await start();

  const answers = await Promise.all([
    press(port, "/skip", "by=tomorrow"),
    press(port, "/skip", ""),
    press(port, "/fail", "channel=fax&how=busy"),
    press(port, "/fail", "channel=email&how=nicely"),
    press(port, "/skip", `by=1h&${"x".repeat(200_000)}`),
    ask(port, "/nothing"),
    press(port, "/", "by=1h"),
  ]);

  expect(answers.map(({ status }) => status)).toEqual([
    400, 400, 400, 400, 413, 404, 404,
  ]);
  expect(answers[0]?.text).toContain('"tomorrow" is not a duration');
  expect(answers[2]?.text).toContain("email, push");
  expect(await ask(port, "/")).toMatchObject({ status: 200 });
});

test("the next one of a channel fails as somebody asked for, and only that one", async () => {
  const { notify, port } = await start();

  await press(port, "/fail", "channel=email&how=refused");
  await notify.a.welcome({ to: bob, title: "One" }, none);

  await vi.waitFor(async () =>
    expect((await readOutbox(port)).stopped).toMatchObject([
      {
        channel: "email",
        notification: "a.welcome",
        outcome: { status: "failed", reason: "refused" },
      },
    ]),
  );

  await notify.a.welcome({ to: bob, title: "Two" }, none);

  const { sent } = await waitForSent(port, 1);

  expect(sent[0]?.letter).toMatchObject({ content: { subject: "Two" } });
});

test("why something was stopped is there, and so is an error of your own code", async () => {
  const heard = vi.spyOn(console, "error").mockImplementation(() => {});
  const { notify, port } = await start();

  await notify.a.hidden({ to: bob, title: "Hello" }, none);
  await notify.a.broken({ to: bob, title: "Hello" }, none);

  await vi.waitFor(async () => {
    const { stopped, errors, waiting } = await readOutbox(port);

    expect(stopped).toMatchObject([
      {
        notification: "a.hidden",
        outcome: { status: "dropped", by: "access" },
      },
    ]);
    expect(errors[0]).toMatchObject({
      channel: "push",
      notification: "a.broken",
      error: "There is no such room",
    });
    // It is tried again.
    expect(waiting).toMatchObject([{ notification: "a.broken" }]);
  });

  // Whoever looks at the terminal hears of it as well.
  expect(heard).toHaveBeenCalled();
});

test("an email stays in a frame that runs nothing, and words are only words", async () => {
  const html = `</iframe><script>alert(1)</script>" onload="alert(2)`;
  const { notify, port } = await start({ html });

  await notify.a.welcome(
    { to: bob, title: `<img src=x onerror="alert(3)">` },
    none,
  );
  await waitForSent(port, 1);

  const { text } = await ask(port, "/");
  const [frame = ""] = /<iframe[^>]*>/.exec(text) ?? [];

  expect(frame).toMatch(/ sandbox="[^"]*"/);
  expect(frame).not.toContain("allow-scripts");
  expect(frame).not.toContain("allow-same-origin");
  expect(text).not.toContain("<script>alert");
  expect(text).not.toContain('onload="alert');
  expect(text).not.toContain("<img src=x");
});

test("a code stands in the letter, as the person would read it, and nowhere else", async () => {
  const { notify, port } = await start();

  await notify.a.code({ to: bob, title: "Hello", code: "4711" }, none);

  const { sent } = await waitForSent(port, 1);

  expect(sent).toMatchObject([
    { letter: { content: { subject: "Code", text: "4711" } } },
  ]);
  expect(sent[0]?.data).toEqual([{ title: "Hello" }]);
});

test("what a plugin held back says who did it, before and after", async () => {
  const { notify, port } = await start();

  await notify.a.lunch({ to: bob, title: "Later" }, none);

  await vi.waitFor(async () =>
    expect((await readOutbox(port)).waiting).toMatchObject([
      { channel: "push", held: { by: "lunch" } },
    ]),
  );

  await press(port, "/skip", "by=1d", { origin: `http://127.0.0.1:${port}` });

  const { sent, waiting } = await waitForSent(port, 1);

  expect(waiting).toEqual([]);
  expect(sent).toMatchObject([{ channel: "push", held: { by: "lunch" } }]);
});

test("a port that is taken is said at the start, and stopping gives it back", async () => {
  const { port, started, worker } = await start();

  const second = await worker.start();

  if (second.status === "running") {
    throw new Error("Two pages cannot have one port");
  }

  expect(second.error.code).toBe("INVALID_CONFIGURATION");
  expect(second.error.message).toContain(`development({ port: ${port + 1} })`);

  if (started.status === "running") {
    await started.stop();
  }

  await expect(ask(port, "/")).rejects.toThrow();

  const again = await worker.start();

  expect(again.status).toBe("running");

  if (again.status === "running") {
    await again.stop();
  }
});
