import { createPreview } from "src/development";
import { memory, Pong, quietHours } from "src/index";
import { openBrowser } from "src/laws/browser.fixture";
import { room, startApp, toPerson } from "src/laws/examples.fixture";
import { hello } from "src/laws/hello.fixture";
import { ask, findPort } from "src/laws/page.fixture";
import { bob, guest, ops, toUser } from "src/laws/people.fixture";
import { createPost } from "src/laws/small.fixture";
import { examples } from "src/sample/examples";
import { RoomId } from "src/sample/ids/RoomId";
import { app } from "src/sample/pong";
import { served } from "src/sample/server";
import { afterEach, expect, test, vi } from "vitest";
import { z } from "zod";

const closing: (() => Promise<void>)[] = [];

const toReader = (id: string) => ({
  id,
  locale: "en",
  zone: "UTC",
  addresses: { post: id, letter: id },
});

const uk: "uk" = "uk";

const people = {
  user: [
    { ...bob, zone: "Europe/Berlin" },
    { ...toUser("olena", { email: null }), locale: uk },
  ],
  guest: [guest],
  team: [ops],
};

const Shots = z.object({
  shots: z.array(z.looseObject({ notification: z.string() })),
});

const [design] = examples.chat.newMessage;

const start = async (
  options: Parameters<typeof createPreview<typeof served>>[1] = {
    examples,
    people,
  },
) => {
  const port = await findPort();

  vi.spyOn(console, "info").mockImplementation(() => {});

  const started = await createPreview(served, options).start({ port });

  if (started.status === "failed") {
    throw started.error;
  }

  closing.push(started.stop);

  return port;
};

const open = async (path: string, options?: Parameters<typeof start>[0]) => {
  const browser = await openBrowser(await start(options), path);

  closing.push(async () => browser.window.close());

  return browser;
};

afterEach(async () => {
  vi.useRealTimers();
  await Promise.all(closing.splice(0).map((close) => close()));
});

test("all of it as data: every notification, on each channel, for each person", async () => {
  const port = await start();
  const { text } = await ask(port, "/preview.json");
  const { shots } = Shots.parse(JSON.parse(text));

  expect(shots).toContainEqual({
    notification: "chat.newMessage",
    channel: "push",
    to: { who: "user", id: "bob", locale: "en" },
    example: "2 together",
    status: "rendered",
    content: { title: "Ann in Design", body: "2 new messages" },
  });
  expect(
    shots.filter(({ notification }) => notification === "orders.changed"),
  ).toHaveLength(3 * 2 * 2);
});

test("one notification on each channel, in the order in which they go, with the words of the person", async () => {
  const { read, document } = await open(
    "/?notification=chat.newMessage&time=14:00",
  );

  expect(read("h1")).toBe("chat.newMessage");

  const rows = [...document.querySelectorAll(".row")].map((row) => ({
    time: row.querySelector("time")?.textContent.trim(),
    words: row.querySelector(".about")?.textContent.trim(),
  }));

  expect(rows).toEqual([
    { time: "14:00", words: "Goes at once." },
    { time: "14:00", words: "Goes at once." },
    {
      time: "15:00",
      words: "Goes after 1 hour. Not sent if they have seen it by then.",
    },
  ]);
  expect(read("#channel-email h3")).toBe("Ann in Design");
  expect(read("#channel-push .card")).toContain("See you at five?");
});

test("late in the evening it waits for the morning, where the person is, and the page says who holds it back", async () => {
  const { read } = await open("/?notification=chat.newMessage&time=23:30");

  expect(read("#channel-push")).toContain("08:00");
  expect(read("#channel-push .about")).toBe(
    "Goes after 8 hours 30 minutes. quietHours holds it back until 08:00. Not sent if they have seen it by then.",
  );
  expect(read("#channel-email .about")).toBe(
    "Goes after 8 hours 30 minutes. It waits 1 hour, and then quietHours holds it back until 08:00. Not sent if they have seen it by then.",
  );
  expect(read("#channel-inbox")).toContain("23:30");
});

test("a channel that somebody has switched off, or has no address for, says why nothing goes, and still shows the words", async () => {
  const { read, press, waitFor } = await open("/?notification=chat.newMessage");

  press("#wants-push");
  await waitFor("#channel-push", "Not sent: they have switched it off");

  expect(read("#channel-push")).toContain("Ann in Design");
  expect(read("#channel-inbox")).toContain("Goes at once");

  press("#person-1");
  await waitFor("#channel-email", "Not sent: they have no address for it");
});

test("typing a time asks again, and the field keeps the focus and what was typed", async () => {
  const { document, window, fill, waitFor } = await open(
    "/?notification=chat.newMessage",
  );

  const field = document.querySelector("#time");

  fill("#time", "23:30");
  await waitFor("#channel-push", "08:00");

  expect(document.activeElement).toBe(field);
  expect(field).toHaveProperty("value", "23:30");
  expect(window.location.search).toContain("time=23%3A30");
});

test("an example that is broken is marked in the list, before anybody opens it", async () => {
  const { document, read, press, waitFor } = await open(
    "/?notification=account.issue",
    {
      people,
      examples: {
        ...examples,
        chat: {
          ...examples.chat,
          newMessage: [
            {
              ...design,
              loaded: {
                ...design.loaded,
                room: { id: RoomId.parse("other"), name: "" },
              },
            },
          ],
        },
      },
    },
  );

  expect(read("#menu [aria-current]")).toContain("issue");
  expect(read("#menu")).toMatch(/newMessage\s+broken/);

  press("#menu a[href*='chat.newMessage']");
  await waitFor("#channels", "loaded.room has the id");

  expect(read("#channels")).toContain(
    "Cannot be worked out: this example is broken.",
  );
  expect(document.querySelector("#channels time")).toBeNull();
  expect(document.title).toBe("chat.newMessage in the preview");
});

test("nonsense in the address shows the first one, and words from outside stay words", async () => {
  const port = await start();

  const { status, text } = await ask(
    port,
    "/?notification=%3Cscript%3E&person=-1&example=99&time=nine&asked=1&wants=x",
  );

  expect(status).toBe(200);
  expect(text).not.toContain("<script>");
  expect(text).toMatch(/<h1[^>]*>chat.newMessage/);
  expect((await ask(port, "/nothing")).status).toBe(404);
});

/** What the page says about each notification of an app that touches nothing by itself. */
const lookAtAll = async ({ isNosy }: { isNosy: boolean }) => {
  const { served: own, touched } = startApp({ isNosy });
  const port = await findPort();

  const started = await createPreview(own, {
    people: { user: [toPerson("bob", "en")] },
    examples: {
      a: {
        said: [{ data: { room, text: "Hi" }, loaded: { room } }],
        code: [{ data: { code: "4711" } }],
        news: [{ data: { issue: 12 } }],
      },
    },
  }).start({ port });

  if (started.status === "failed") {
    throw started.error;
  }

  closing.push(started.stop);

  const pages = await Promise.all(
    ["a.said", "a.code", "a.news"].map((name) =>
      ask(port, `/?notification=${name}&asked=1&wants=email`),
    ),
  );

  return {
    pages: pages.map(({ text }) => text),
    touched: new Set(touched.mock.calls.flat()),
  };
};

test("no database, no access, no vault and no provider is asked", async () => {
  const { pages, touched } = await lookAtAll({ isNosy: false });

  for (const page of pages) {
    expect(page).toContain("Goes at once.");
  }

  expect(touched).toEqual(new Set());
});

test("only your plugins are asked, because they know when it goes. One that throws is named", async () => {
  const { pages, touched } = await lookAtAll({ isNosy: true });

  for (const page of pages) {
    expect(page).toContain("because the plugin &#34;nosy&#34; threw");
    expect(page).toContain("Cannot be worked out: a plugin threw.");
  }

  expect(touched).toEqual(new Set(["a plugin"]));
});

test("somebody else has the port", async () => {
  const port = await start();

  expect(
    await createPreview(served, { examples, people }).start({ port }),
  ).toMatchObject({
    status: "failed",
    error: { code: "INVALID_CONFIGURATION" },
  });
});

test("words that say what time it is are shown for the time when each channel goes", async () => {
  const pong = new Pong({
    store: memory(),
    channels: { post: createPost().post, letter: createPost().post },
    people: {
      user: async (ids: string[]) => ids.map((id) => toReader(id)),
    },
    plugins: [quietHours({ from: "22:00", until: "08:00" })],
    mode: "live",
  });

  const letter = pong.notification({
    ...hello,
    channels: { post: "now", letter: { after: "1h", unless: "seen" } },
    content: ({ now }) => ({
      title: `Written at ${now.toISOString().slice(11, 16)}`,
      text: "",
      opens: app.signIn({}),
    }),
  });

  const port = await findPort();

  const started = await createPreview(pong.serve({ a: { letter } }), {
    people: { user: [toReader("bob")] },
    examples: { a: { letter: [{ data: { n: 1 } }] } },
  }).start({ port });

  if (started.status === "failed") {
    throw started.error;
  }

  closing.push(started.stop);

  const read = async (time: string) => {
    const { text } = await ask(port, `/?notification=a.letter&time=${time}`);

    return text.match(/Written at \d\d:\d\d/g);
  };

  expect(await read("14:00")).toEqual(["Written at 14:00", "Written at 15:00"]);
  expect(await read("23:30")).toEqual(["Written at 08:00", "Written at 08:00"]);
});
