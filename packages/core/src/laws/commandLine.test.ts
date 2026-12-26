import { createPreview, development } from "src/development";
import { channel, link, memory, Pong } from "src/index";
import { createComputer } from "src/laws/commandLine.fixture";
import { ask, findPort } from "src/laws/page.fixture";
import { afterEach, expect, test, vi } from "vitest";
import { z } from "zod";

const access: "everyone" = "everyone";
const activity: "activity" = "activity";
const to: "user" = "user";
const now: "now" = "now";

type Id = string | number;

const toPerson = (id: Id) => ({
  id,
  locale: "en",
  zone: "UTC",
  addresses: { push: `${id}` },
});

const pong = new Pong({
  store: memory(),
  mode: development(),
  channels: {
    push: channel({
      address: z.string(),
      content: ({ title }) => ({ title }),
      send: async () => ({ status: "submitted" }),
    }),
  },
  people: { user: async (ids: Id[]) => ids.map(toPerson) },
  plugins: [],
});

const greet = (text: z.ZodType<string, string>) =>
  pong.notification({
    kind: activity,
    to,
    access,
    data: { text },
    channels: { push: now },
    content: (message) => ({
      title: `Hi ${message.text}`,
      text: "",
      opens: link("https://app.example"),
    }),
  });

const people = { user: [toPerson("bob")] };
const served = pong.serve({ a: { hello: greet(z.string()) } });

const preview = createPreview(served, {
  people,
  examples: { a: { hello: [{ data: { text: "Bob" } }] } },
});

const stricter = createPreview(
  pong.serve({
    a: { hello: greet(z.enum(["Ann"])), more: greet(z.string()) },
  }),
  {
    people,
    examples: {
      a: {
        hello: [{ data: { text: "Ann" } }],
        more: [{ data: { text: "Bob" } }],
      },
    },
  },
);

const without = createPreview(pong.serve({ a: { more: greet(z.string()) } }), {
  people,
  examples: { a: { more: [{ data: { text: "Bob" } }] } },
});

const only = createPreview(pong.serve({ a: { last: greet(z.string()) } }), {
  people,
  examples: { a: { last: [{ data: { text: "Bob" } }] } },
});

/** The same computer, before and after somebody has changed the app. */
const start = (first: object = { preview }) => {
  let exported = first;

  return {
    ...createComputer({ "pong.config.ts": () => exported }),
    change: (next: object) => {
      exported = next;
    },
  };
};

const closing: (() => Promise<void>)[] = [];

afterEach(async () => {
  await Promise.all(closing.splice(0).map((close) => close()));
});

test("check: there is no file yet, then it is written, and then everything is fine", async () => {
  const { run, files } = start();

  expect(await run("check")).toEqual({
    end: 1,
    err: "",
    out: "There is no pong.lock.json yet. Write it, and commit it: pong check --update\n",
  });
  expect(files.size).toBe(0);

  const written = await run("check --update");

  expect(written.end).toBe(0);
  expect(written.out).toContain("Wrote pong.lock.json. Commit it");
  expect(JSON.parse(files.get("pong.lock.json") ?? "")).toMatchObject({
    version: 1,
    notifications: { "a.hello": { channels: ["push"] } },
  });

  expect(await run("check")).toEqual({
    end: 0,
    err: "",
    out: "pong.lock.json is up to date, and nothing breaks\n",
  });
});

test("check: something new breaks nothing, but the file has to know it", async () => {
  const { run, files, change } = start({ preview: without });

  await run("check --update");
  change({ preview: stricter });

  const { end, out } = await run("check");

  expect(end).toBe(1);
  expect(out).toContain("a.hello (new)");
  expect(out).toContain(
    "Nothing breaks, but pong.lock.json is old. Run: pong check --update",
  );

  await run("check --update");

  expect(files.get("pong.lock.json")).toContain("a.hello");
  expect((await run("check")).end).toBe(0);
});

test("check: whoever breaks what waits has to say so for each name, and until then nothing is written", async () => {
  const { run, files, change } = start();

  await run("check --update");
  change({ preview: stricter });

  const before = files.get("pong.lock.json");

  for (const command of [
    "check",
    "check --update",
    "check --update --accept a.more",
    "check --accept a.typo",
  ]) {
    const { end, out, err } = await run(command);

    expect(end).toBeGreaterThan(0);
    expect(`${out}${err}`).toContain("a.hello");
    expect(files.get("pong.lock.json")).toBe(before);
  }

  expect((await run("check")).out).toContain(
    'a.hello (outdated): What waits does not fit any more. text: Invalid input: expected "Ann"',
  );

  expect((await run("check --accept a.hello")).end).toBe(0);
  expect((await run("check")).end).toBe(0);
});

test("check: to lose one thing is not to lose another", async () => {
  const { run, files, change } = start({ preview: stricter });

  await run("check --update");
  change({ preview: only });

  const before = files.get("pong.lock.json");

  expect(await run("check --accept a.hello")).toMatchObject({ end: 1 });
  expect(files.get("pong.lock.json")).toBe(before);

  expect(await run("check --accept a.hello --accept a.more")).toMatchObject({
    end: 0,
  });
  expect(files.get("pong.lock.json")).not.toBe(before);
});

test("check --json: one object with one status, for a program", async () => {
  const { run, change } = start();

  const read = async (command: string): Promise<unknown> =>
    JSON.parse((await run(command)).out);

  expect(await read("check --json")).toMatchObject({
    status: "old",
    breaks: [],
    warnings: [],
    news: [{ name: "a.hello", reason: "new" }],
  });
  expect(await read("check --json --update")).toMatchObject({
    status: "written",
  });
  expect(await read("check --json")).toEqual({
    status: "current",
    breaks: [],
    warnings: [],
    news: [],
  });

  change({ preview: without });

  expect(await read("check --json --update")).toMatchObject({
    status: "broken",
    breaks: [{ name: "a.hello", reason: "gone" }],
  });
});

test("check: a file that git could not merge is said to be that", async () => {
  const { run, files } = start();

  files.set("pong.lock.json", "<<<<<<< HEAD\n{}");

  const { end, err } = await run("check --update");

  expect(end).toBe(2);
  expect(err).toContain("pong.lock.json is no JSON");
  expect(files.get("pong.lock.json")).toBe("<<<<<<< HEAD\n{}");
});

test("check: a file that an editor on Windows has saved is read like any other", async () => {
  const { run, files } = start();

  await run("check --update");
  files.set("pong.lock.json", `\uFEFF${files.get("pong.lock.json")}`);

  expect(await run("check")).toMatchObject({ end: 0 });
});

test("check: what it says to type works, also for a name with a space", async () => {
  const name = "it's sent";

  const { run, change } = start({
    preview: createPreview(pong.serve({ a: { [name]: greet(z.string()) } }), {
      people,
      examples: { a: { [name]: [{ data: { text: "Bob" } }] } },
    }),
  });

  await run("check --update");
  change({ preview: only });

  expect((await run("check")).out).toContain(
    "pong check --accept 'a.it'\\''s sent'",
  );
});

test("an error without a message is not said as nothing", async () => {
  const refused = new AggregateError([
    new Error("connect ECONNREFUSED ::1:5432"),
    new Error("connect ECONNREFUSED 127.0.0.1:5432"),
  ]);

  const { run } = createComputer({
    "pong.config.ts": () => {
      throw refused;
    },
    "other.ts": () => {
      throw new TypeError();
    },
  });

  expect(await run("check")).toMatchObject({
    end: 2,
    err: "connect ECONNREFUSED ::1:5432, and connect ECONNREFUSED 127.0.0.1:5432\n",
  });
  expect(await run("check --app other.ts")).toMatchObject({
    end: 2,
    err: "TypeError\n",
  });
});

test("explain: what became of it, channel by channel, for a person with any kind of id", async () => {
  const { run } = start();

  await served.notify.a.hello(
    { to: { id: "bob" }, text: "Bob" },
    { tx: "none" },
  );
  await served.notify.a.hello({ to: { id: 42 }, text: "Bob" }, { tx: "none" });

  // Two that read like something else, and are only texts.
  for (const id of ["12e45678", "null"]) {
    await served.notify.a.hello({ to: { id }, text: "Bob" }, { tx: "none" });
  }

  await served.worker.run();

  for (const who of [
    "user:bob",
    'user:"bob"',
    "user:42",
    "user:12e45678",
    "user:null",
  ]) {
    const { end, out } = await run(`explain ${who} a.hello`);

    expect(end).toBe(0);
    expect(out).toMatch(/\d{4}-\d\d-\d\d \d\d:\d\d:\d\d {2}sent/);
    expect(out).toMatch(/push .*The provider has it/);
  }

  const { out } = await run("explain user:bob a.hello --json");

  expect(JSON.parse(out)).toMatchObject({
    messages: [
      {
        channels: {
          push: [
            { outcome: { status: "pending" } },
            { outcome: { status: "submitted" } },
          ],
        },
      },
    ],
  });
});

test.each([
  {
    command: "explain user:eve a.hello",
    end: 1,
    says: "a.hello was never sent to user:eve",
  },
  {
    command: "explain user:bob a.typo",
    end: 2,
    says: "Nobody serves a.typo. There is a.hello",
  },
  {
    command: "explain guest:bob a.hello",
    end: 2,
    says: "a.hello goes to a user, so ask for user:<id>",
  },
  { command: "explain bob a.hello", end: 2, says: "ask for user:<id>" },
  { command: "explain user:bob", end: 2, says: "pong explain <person>" },
  { command: "", end: 2, says: "pong check" },
  { command: "chek", end: 2, says: 'There is no command "chek"' },
  { command: "check --port 4", end: 2, says: "check has no --port" },
  { command: "check --updat", end: 2, says: "--updat" },
  { command: "check now", end: 2, says: 'check does not know "now"' },
  { command: "preview --port x", end: 2, says: "--port needs a number" },
  { command: "check --app b.ts", end: 2, says: "Cannot find b.ts" },
  { command: "--help", end: 0, says: "pong check" },
  { command: "check --help", end: 0, says: "pong check" },
])(
  "whoever types something else is told what to type: $command",
  async ({ command, end, says }) => {
    const answer = await start().run(command);

    expect(answer.end).toBe(end);
    expect(`${answer.out}${answer.err}`).toContain(says);
  },
);

test("an app that cannot be loaded, or has no preview, says what is missing", async () => {
  const none = await createComputer({}).run("check");
  const wrong = await start({ served }).run("check");

  expect(none.end).toBe(2);
  expect(none.err).toContain("There is no pong.config.ts");
  expect(none.err).toContain("createPreview(");
  expect(wrong.end).toBe(2);
  expect(wrong.err).toContain("pong.config.ts exports no preview");
});

test("preview --json: all words of all notifications, and whether one is broken", async () => {
  const good = await start().run("preview --json");

  expect(good.end).toBe(0);
  expect(JSON.parse(good.out)).toEqual({
    shots: [
      {
        notification: "a.hello",
        channel: "push",
        to: { who: "user", id: "bob", locale: "en" },
        example: "example 1",
        status: "rendered",
        content: { title: "Hi Bob" },
      },
    ],
  });

  const broken = createPreview(served, {
    people,
    examples: { a: { hello: [{ data: { text: "undefined" } }] } },
  });

  const bad = await start({ broken }).run("preview --json");

  expect(bad.end).toBe(1);
  expect(JSON.parse(bad.out)).toMatchObject({ shots: [{ status: "broken" }] });
});

test("preview: the page stays open, and a port that is taken is said out loud", async () => {
  vi.spyOn(console, "info").mockImplementation(() => {});

  const port = await findPort();
  const { run } = start();
  const { end } = await run(`preview --port ${port}`);

  if (typeof end === "number") {
    throw new Error("It ended");
  }

  closing.push(end.stop);

  expect((await ask(port, "/")).text).toContain("a.hello");

  const second = await run(`preview --port ${port}`);

  expect(second.end).toBe(2);
  expect(second.err).toContain(`Port ${port} cannot be used`);
});
