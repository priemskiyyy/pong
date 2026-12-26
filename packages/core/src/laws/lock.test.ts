import { entity, secret } from "src/index";
import { hello } from "src/laws/hello.fixture";
import type { Version } from "src/laws/lock.fixture";
import { checkVersions, deploy } from "src/laws/lock.fixture";
import { pretend } from "src/laws/pretend.fixture";
import { examples as sampled } from "src/sample/examples";
import { app, pong } from "src/sample/pong";
import { served as sample } from "src/sample/server";
import { checkLock } from "src/testing";
import type { Values } from "src/types/internal/Values";
import { expect, test } from "vitest";
import { z } from "zod";

const now: "now" = "now";
const guest: "guest" = "guest";
const opens = app.signIn({});

const say = (text: string) => ({ title: "Hello", text, opens });

const rooms = entity({
  id: z.string(),
  load: async (ids) => ids.map((id) => ({ id, name: `Room ${id}` })),
});

const houses = entity({
  id: z.string(),
  load: async (ids) => ids.map((id) => ({ id, name: `House ${id}` })),
});

const base = { ...hello, channels: { push: now } };

const blank = pong.notification({
  ...hello,
  data: {},
  channels: { push: now },
});

/** One notification with the name a.one, which is what every version of these tests is about. */
const serve = (one: object, ...examples: Values[]): Version => ({
  served: pong.serve({ a: { one: pretend<typeof blank>(one) } }),
  examples: { "a.one": examples.map((data) => ({ data })) },
});

const text = serve(
  pong.notification({
    ...base,
    data: { text: z.string() },
    content: ({ text }) => say(text),
  }),
  { text: "one" },
);

const code = pong.notification({
  ...hello,
  data: { code: secret(z.string()) },
  channels: { sms: { content: ({ code }) => ({ text: code }) } },
  content: () => say(""),
});

/** What stands in the database, and nobody should ever read. */
const toSealed = (code: string) =>
  btoa(encodeURIComponent(JSON.stringify(code)))
    .split("")
    .reverse()
    .join("");

const two = pong.notification({
  ...base,
  data: { text: z.string() },
  content: ({ text }) => say(text),
});

const roles = z.enum(["guest", "owner"]);
const sayRole = ({ who }: { who: { role: string } }) => say(who.role);

const cases: {
  change: string;
  versions: Version[];
  arrives: string[];
  reasons: string[];
}[] = [
  {
    change: "nothing",
    versions: [text, text],
    arrives: ["one"],
    reasons: [],
  },
  {
    change: "a field is there now that has a default",
    versions: [
      text,
      serve(
        pong.notification({
          ...base,
          data: { text: z.string(), extra: z.string().default("fine") },
          content: ({ text, extra }) => say(`${text} ${extra}`),
        }),
        { text: "one", extra: "two" },
      ),
    ],
    arrives: ["one fine"],
    reasons: [],
  },
  {
    change: "a field is there now that has to be there",
    versions: [
      text,
      serve(
        pong.notification({
          ...base,
          data: { text: z.string(), extra: z.string() },
          content: ({ text, extra }) => say(`${text} ${extra}`),
        }),
        { text: "one", extra: "two" },
      ),
    ],
    arrives: [],
    reasons: ["outdated"],
  },
  {
    change: "a field that could be missing for one version has to be there",
    versions: [
      text,
      serve(
        pong.notification({
          ...base,
          data: { text: z.string(), extra: z.string().optional() },
          content: ({ text }) => say(text),
        }),
        { text: "one", extra: "two" },
      ),
      serve(
        pong.notification({
          ...base,
          data: { text: z.string(), extra: z.string() },
          content: ({ text, extra }) => say(`${text} ${extra}`),
        }),
        { text: "one", extra: "two" },
      ),
    ],
    arrives: [],
    reasons: ["outdated"],
  },
  {
    change: "a field is gone",
    versions: [
      text,
      serve(
        pong.notification({ ...base, data: {}, content: () => say("nothing") }),
        {},
      ),
    ],
    arrives: ["nothing"],
    reasons: [],
  },
  {
    change: "a word is not allowed any more",
    versions: [
      text,
      serve(
        pong.notification({
          ...base,
          data: { text: z.enum(["two", "three"]) },
          content: ({ text }) => say(text),
        }),
        { text: "two" },
      ),
    ],
    arrives: [],
    reasons: ["outdated"],
  },
  {
    change: "a word is gone, and others of the same kind stay",
    versions: [
      serve(
        pong.notification({
          ...base,
          data: { text: z.enum(["two", "three", "four"]) },
          content: ({ text }) => say(text),
        }),
        { text: "two" },
        { text: "three" },
        { text: "four" },
      ),
      serve(
        pong.notification({
          ...base,
          data: { text: z.enum(["two", "four"]) },
          content: ({ text }) => say(text),
        }),
        { text: "two" },
        { text: "four" },
      ),
    ],
    arrives: ["two", "four"],
    reasons: ["outdated"],
  },
  {
    change: "a default is gone, and no example ever left its field out",
    versions: [
      {
        ...serve(
          pong.notification({
            ...base,
            data: { text: z.string(), role: roles.default("guest") },
            content: ({ text, role }) => say(`${text} ${role}`),
          }),
          { text: "one", role: "guest" },
          { text: "one", role: "owner" },
        ),
        sends: [{ text: "one" }, { text: "two", role: "owner" }],
      },
      serve(
        pong.notification({
          ...base,
          data: { text: z.string(), role: roles },
          content: ({ text, role }) => say(`${text} ${role}`),
        }),
        { text: "one", role: "guest" },
        { text: "one", role: "owner" },
      ),
    ],
    arrives: ["two owner"],
    reasons: ["outdated"],
  },
  {
    change:
      "a field inside of another one has to be there, and could be missing",
    versions: [
      {
        ...serve(
          pong.notification({
            ...base,
            data: {
              who: z.object({ role: roles, note: z.string().optional() }),
            },
            content: sayRole,
          }),
          { who: { role: "guest", note: "more" } },
        ),
        sends: [{ who: { role: "guest" } }],
      },
      serve(
        pong.notification({
          ...base,
          data: { who: z.object({ role: roles, note: z.string() }) },
          content: sayRole,
        }),
        { who: { role: "guest", note: "more" } },
      ),
    ],
    arrives: [],
    reasons: ["outdated"],
  },
  {
    change: "null is not allowed any more, and no example ever showed it",
    versions: [
      {
        ...serve(
          pong.notification({
            ...base,
            data: { text: z.string().nullable() },
            content: ({ text }) => say(text ?? "none"),
          }),
          { text: "one" },
        ),
        sends: [{ text: null }],
      },
      text,
    ],
    arrives: [],
    reasons: ["outdated"],
  },
  {
    change: "a secret has to be there, and could be missing",
    versions: [
      {
        ...serve(
          pong.notification({
            ...hello,
            data: { code: secret(z.string().optional()) },
            channels: {
              sms: { content: ({ code }) => ({ text: code ?? "none" }) },
            },
            content: () => say(""),
          }),
          { code: "4711" },
        ),
        sends: [{}],
      },
      serve(code, { code: "4711" }),
    ],
    arrives: [],
    reasons: ["outdated"],
  },
  {
    change: "every example has one more field now, and later one word needs it",
    versions: [
      serve(
        pong.notification({
          ...base,
          data: { who: z.object({ role: roles }) },
          content: sayRole,
        }),
        { who: { role: "guest" } },
        { who: { role: "owner" } },
      ),
      serve(
        pong.notification({
          ...base,
          data: { who: z.object({ role: roles, note: z.string().optional() }) },
          content: sayRole,
        }),
        { who: { role: "guest", note: "more" } },
        { who: { role: "owner", note: "more" } },
      ),
      serve(
        pong.notification({
          ...base,
          data: {
            who: z.union([
              z.object({
                role: z.literal("guest"),
                note: z.string().optional(),
              }),
              z.object({ role: z.literal("owner"), note: z.string() }),
            ]),
          },
          content: sayRole,
        }),
        { who: { role: "guest", note: "more" } },
        { who: { role: "owner", note: "more" } },
      ),
    ],
    arrives: ["guest"],
    reasons: ["outdated"],
  },
  {
    change: "a schema that never looked at a value looks at it now",
    versions: [
      serve(
        pong.notification({
          ...base,
          data: { text: z.custom<string>() },
          content: ({ text }) => say(text),
        }),
        { text: "one" },
      ),
      text,
    ],
    arrives: ["one"],
    reasons: [],
  },
  {
    change: "a text is an entity now",
    versions: [
      text,
      serve(
        pong.notification({
          ...base,
          data: { text: rooms },
          content: ({ text }) => say(text.name),
        }),
        { text: { id: "r1" } },
      ),
    ],
    arrives: [],
    reasons: ["outdated"],
  },
  {
    change: "an entity is a text now",
    versions: [
      serve(
        pong.notification({
          ...base,
          data: { room: rooms },
          content: ({ room }) => say(room.name),
        }),
        { room: { id: "r1" } },
      ),
      serve(
        pong.notification({
          ...base,
          data: { room: z.string() },
          content: ({ room }) => say(room),
        }),
        { room: "r1" },
      ),
    ],
    arrives: [],
    reasons: ["outdated"],
  },
  {
    change: "something with an id is an entity now",
    versions: [
      serve(
        pong.notification({
          ...base,
          data: { room: z.object({ id: z.string() }) },
          content: ({ room }) => say(room.id),
        }),
        { room: { id: "r1" } },
      ),
      serve(
        pong.notification({
          ...base,
          data: { room: rooms },
          content: ({ room }) => say(room.name),
        }),
        { room: { id: "r1" } },
      ),
    ],
    arrives: ["Room r1"],
    reasons: [],
  },
  {
    // Nobody can see this from the data. The skill says to give such a field another name.
    change: "a field finds another entity with the same kind of id",
    versions: [
      serve(
        pong.notification({
          ...base,
          data: { place: rooms },
          content: ({ place }) => say(place.name),
        }),
        { place: { id: "r1" } },
      ),
      serve(
        pong.notification({
          ...base,
          data: { place: houses },
          content: ({ place }) => say(place.name),
        }),
        { place: { id: "r1" } },
      ),
    ],
    arrives: ["House r1"],
    reasons: [],
  },
  {
    change: "a secret is none any more, and would be read as it was sealed",
    versions: [
      serve(code, { code: "4711" }),
      serve(
        pong.notification({
          ...hello,
          data: { code: z.string() },
          channels: { sms: { content: ({ code }) => ({ text: code }) } },
          content: ({ code }) => say(code),
        }),
        { code: "4711" },
      ),
    ],
    arrives: [toSealed("4711")],
    reasons: ["outdated"],
  },
  {
    change: "a text is a secret now",
    versions: [
      serve(
        pong.notification({
          ...hello,
          data: { code: z.string() },
          channels: { sms: { content: ({ code }) => ({ text: code }) } },
          content: ({ code }) => say(code),
        }),
        { code: "4711" },
      ),
      serve(code, { code: "4711" }),
    ],
    arrives: [],
    reasons: ["outdated"],
  },
  {
    change: "a secret is a text now that may be missing",
    versions: [
      serve(code, { code: "4711" }),
      serve(
        pong.notification({
          ...hello,
          data: { code: z.string().optional() },
          channels: {
            sms: { content: ({ code }) => ({ text: code ?? "none" }) },
          },
          content: ({ code }) => say(code ?? "none"),
        }),
        { code: "4711" },
      ),
    ],
    arrives: [toSealed("4711")],
    reasons: ["outdated"],
  },
  {
    change: "a text is a secret now that may be missing",
    versions: [
      serve(
        pong.notification({
          ...hello,
          data: { code: z.string() },
          channels: { sms: { content: ({ code }) => ({ text: code }) } },
          content: ({ code }) => say(code),
        }),
        { code: "4711" },
      ),
      serve(
        pong.notification({
          ...hello,
          data: { code: secret(z.string().optional()) },
          channels: {
            sms: { content: ({ code }) => ({ text: code ?? "none" }) },
          },
          content: () => say(""),
        }),
        { code: "4711" },
      ),
    ],
    arrives: [],
    reasons: ["outdated"],
  },
  {
    change: "a secret is there now that has to be there",
    versions: [
      serve(
        pong.notification({
          ...hello,
          data: {},
          channels: { sms: { content: () => ({ text: "none" }) } },
          content: () => say(""),
        }),
        {},
      ),
      serve(code, { code: "4711" }),
    ],
    arrives: [],
    reasons: ["outdated"],
  },
  {
    change: "it goes to a guest now",
    versions: [
      text,
      serve(
        pong.notification({
          ...base,
          to: guest,
          channels: { email: now },
          data: { text: z.string() },
          content: ({ text }) => say(text),
        }),
        { text: "one" },
      ),
    ],
    arrives: [],
    reasons: ["other-people"],
  },
  {
    change: "it is gone",
    versions: [text, { served: pong.serve({}), examples: {} }],
    arrives: [],
    reasons: ["gone"],
  },
  {
    change: "it has another name, and says so",
    versions: [
      text,
      {
        served: pong.serve({ b: { two } }, { renamed: { "a.one": "b.two" } }),
        examples: { "b.two": [{ data: { text: "one" } }] },
      },
    ],
    arrives: ["one"],
    reasons: [],
  },
  {
    change: "it has another name, and nobody says so",
    versions: [
      text,
      {
        served: pong.serve({ b: { two } }),
        examples: { "b.two": [{ data: { text: "one" } }] },
      },
    ],
    arrives: [],
    reasons: ["gone"],
  },
  {
    change: "it got another name two deploys ago, and nobody says so any more",
    versions: [
      text,
      {
        served: pong.serve({ b: { two } }, { renamed: { "a.one": "b.two" } }),
        examples: { "b.two": [{ data: { text: "one" } }] },
      },
      {
        served: pong.serve({ b: { two } }),
        examples: { "b.two": [{ data: { text: "one" } }] },
      },
    ],
    arrives: [],
    reasons: ["gone"],
  },
];

test.each(cases)(
  "what the lock file says about a deploy is what happens in it: $change",
  async ({ versions, arrives, reasons }) => {
    const checked = await checkVersions(versions);

    expect(checked.at(-1)?.breaks.map(({ reason }) => reason)).toEqual(reasons);
    expect(await deploy(versions)).toEqual(arrives);
  },
);

test("what somebody has said yes to is fine from then on, and the file does not change by itself", async () => {
  for (const { versions } of cases) {
    const last = versions.slice(-1);
    const [first, second] = await checkVersions([...last, ...last]);

    expect(second).toEqual({
      breaks: [],
      warnings: [],
      news: [],
      lock: first?.lock,
    });
  }
});

test("the whole sample: every notification is in the file, and no secret", async () => {
  const { news, breaks, lock } = await checkLock(sample, {
    examples: sampled,
    lock: null,
  });

  expect(breaks).toEqual([]);
  expect(news.map(({ name, reason }) => `${reason} ${name}`)).toEqual(
    Object.keys(lock.notifications).map((name) => `new ${name}`),
  );
  expect(lock.notifications["account.signInCode"]).toEqual({
    kind: "urgent",
    to: "user",
    channels: ["email", "sms"],
    formerly: [],
    examples: [{ data: { attempt: { id: "a1" } }, secrets: ["code"] }],
  });
  expect(lock.notifications["chat.newMessage"]?.examples).toEqual([
    { data: { message: { id: "m1" }, room: { id: "design" } }, secrets: [] },
  ]);
});

/** The lock file of one version, next to another version. */
const compare = async (...versions: Version[]) => {
  const checked = await checkVersions(versions);

  return checked.at(-1);
};

const saying = pong.notification({
  ...base,
  data: { text: z.string() },
  channels: { push: now, inbox: now },
  content: ({ text }) => say(text),
});

const wide = serve(saying, { text: "one" });

test("a channel is gone, or the kind is another one: what waits is partly lost, and that is only a warning", async () => {
  const urgent: "urgent" = "urgent";

  const checked = await compare(
    wide,
    serve(
      pong.notification({
        ...base,
        kind: urgent,
        data: { text: z.string() },
        content: ({ text }) => say(text),
      }),
      { text: "one" },
    ),
  );

  expect(checked?.breaks).toEqual([]);
  expect(checked?.news).toEqual([]);
  expect(checked?.warnings).toEqual([
    {
      name: "a.one",
      reason: "channel-gone",
      why: "It does not go by inbox any more, so what waits for inbox is lost",
    },
    {
      name: "a.one",
      reason: "other-kind",
      why: 'It was "activity" and is "urgent" now, and what waits goes by the new rules',
    },
  ]);
});

test("everything new breaks nothing, and the file has to know it before the next deploy", async () => {
  const more = pong.notification({
    ...base,
    data: { text: z.string(), extra: z.string().optional() },
    channels: { push: now, inbox: now },
    content: ({ text }) => say(text),
  });

  const checked = await compare(text, {
    served: pong.serve(
      { b: { more, saying } },
      { renamed: { "a.one": "b.more" } },
    ),
    examples: {
      "b.more": [{ data: { text: "two", extra: "three" } }],
      "b.saying": [{ data: { text: "four" } }],
    },
  });

  expect(checked?.breaks).toEqual([]);
  expect(checked?.warnings).toEqual([]);
  expect(checked?.news.map(({ name, reason }) => `${name}: ${reason}`)).toEqual(
    [
      "b.more: renamed",
      "b.more: new-channel",
      "b.more: new-data",
      "b.saying: new",
    ],
  );
  // What waits since the first version is still in it, because it still waits.
  expect(checked?.lock.notifications["b.more"]).toEqual({
    kind: "activity",
    to: "user",
    channels: ["inbox", "push"],
    formerly: ["a.one"],
    examples: [
      { data: { extra: "three", text: "two" }, secrets: [] },
      { data: { text: "one" }, secrets: [] },
    ],
  });
});

test("a field may be missing from now on: the file has to know it, or nobody would notice when that ends", async () => {
  const strict = pong.notification({
    ...base,
    data: { text: z.string(), extra: z.string() },
    content: ({ text }) => say(text),
  });

  const loose = pong.notification({
    ...base,
    data: { text: z.string(), extra: z.string().optional() },
    content: ({ text }) => say(text),
  });

  const example = { text: "one", extra: "more" };

  const [, second, third] = await checkVersions([
    serve(strict, example),
    serve(loose, example),
    serve(strict, example),
  ]);

  expect(second?.news).toEqual([
    {
      name: "a.one",
      reason: "new-data",
      why: "The lock file does not know yet that it also goes without extra",
    },
  ]);
  expect(third?.breaks).toMatchObject([{ name: "a.one" }]);
});

test("other examples: the file learns each of them, and forgets the old one that looks the same", async () => {
  const optional = pong.notification({
    ...base,
    data: { text: z.string(), extra: z.string().optional() },
    content: ({ text }) => say(text),
  });

  const [, second] = await checkVersions([
    serve(optional, { text: "one" }, { text: "two", extra: "more" }),
    serve(optional, { text: "three" }, { text: "four" }, { text: "four" }),
  ]);

  expect(second?.breaks).toEqual([]);
  expect(second?.news).toEqual([
    {
      name: "a.one",
      reason: "new-data",
      why: "The lock file does not know 2 of its examples yet",
    },
  ]);
  expect(second?.lock.notifications["a.one"]?.examples).toEqual([
    { data: { text: "three" }, secrets: [] },
    { data: { text: "four" }, secrets: [] },
    { data: { extra: "more", text: "two" }, secrets: [] },
  ]);
});

test("the same examples in another order, and one less, say nothing new", async () => {
  const one = pong.notification({
    ...base,
    data: { text: z.string() },
    content: ({ text }) => say(text),
  });

  const [, second] = await checkVersions([
    serve(one, { text: "one" }, { text: "two" }, { text: "three" }),
    serve(one, { text: "three" }, { text: "one" }),
  ]);

  expect(second?.news).toEqual([]);
});

test("an example that is broken is named, and the file says nothing about it", async () => {
  const check = checkVersions([serve(two, { text: 4 })]);

  await expect(check).rejects.toThrow(
    "An example of a.one is broken: text: Invalid input: expected string, received number",
  );
});

test.each([
  { lock: [], why: "it has no notifications" },
  { lock: { version: 1, notifications: [] }, why: "it has no notifications" },
  { lock: { version: 2, notifications: {} }, why: "Update Pong" },
  { lock: { version: 2, messages: {} }, why: "Update Pong" },
  { lock: { notifications: {} }, why: "it has no version" },
  { broken: { to: 4 }, why: "a.one does not say who gets it" },
  { broken: { kind: "loud" }, why: "a.one has no kind" },
  { broken: { channels: "push" }, why: "channels of a.one is no list" },
  { broken: { channels: [4] }, why: "channels of a.one is no list of texts" },
  { broken: { formerly: null }, why: "formerly of a.one is no list" },
  { broken: { examples: {} }, why: "a.one has no examples" },
  { broken: { examples: [4] }, why: "an example of a.one has no data" },
  {
    broken: { examples: [{ data: {} }] },
    why: "secrets of a.one is no list",
  },
])(
  "a lock file that somebody has broken is not taken for an empty one: $why",
  async ({ lock, broken, why }) => {
    const [checked] = await checkVersions([text]);
    const good = checked?.lock.notifications["a.one"];

    const given = lock ?? {
      version: 1,
      notifications: { "a.one": { ...good, ...broken } },
    };

    await expect(checkVersions([text], pretend(given))).rejects.toThrow(why);
  },
);
