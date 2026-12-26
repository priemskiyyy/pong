import { HeldClock } from "src/engine/time/HeldClock";
import { memory, Pong } from "src/index";
import { openApp } from "src/laws/app.fixture";
import { hello } from "src/laws/hello.fixture";
import { ann, bob, none, noon, ops } from "src/laws/people.fixture";
import { start } from "src/laws/start.fixture";
import { channels } from "src/sample/channels";
import { people } from "src/sample/people";
import { app, pong } from "src/sample/pong";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import { createTestPong } from "src/testing/createTestPong";
import { startWorld } from "src/testing/startWorld";
import { expect, test } from "vitest";

const counted = pong.notification({
  ...hello,
  channels: { inbox: "now", email: { after: "1h", unless: "seen" } },
  content: ({ n }) => ({ title: `${n}`, text: "Look", opens: app.signIn({}) }),
});

/** An app with an inbox, and so many messages for Bob, a minute apart. */
const startInbox = async (count: number) => {
  const world = createTestPong(pong.serve({ a: { counted } }), {
    now: noon,
    people: { user: [bob, ann] },
  });

  const send = async (n: number) => {
    await world.notify.a.counted({ to: bob, n }, none);
    await world.advance("1m");
  };

  for (let n = 1; n <= count; n += 1) {
    await send(n);
  }

  return {
    ...world,
    send,
    phone: openApp((request) => world.respond(request, { as: { user: bob } })),
    other: openApp((request) => world.respond(request, { as: { user: ann } })),
  };
};

const startApp = () => {
  const world = start();

  return {
    ...world,
    phone: openApp((request) => world.respond(request, { as: { user: bob } })),
    other: openApp((request) => world.respond(request, { as: { user: ann } })),
    team: openApp((request) => world.respond(request, { as: { team: ops } })),
  };
};

test("the inbox of this person, page by page, and nobody else's", async () => {
  const { phone, other, person } = await startInbox(3);
  const { status, body } = await phone.get("?show=inbox&max=2");
  const his = await phone.readInbox("&max=2");
  const { items } = await person({ user: bob }).inbox();

  expect(status).toBe(200);
  expect(body).toEqual({
    person: his.person,
    items: items.slice(0, 2).map(({ sent, ...item }) => ({
      ...item,
      sent: sent.toISOString(),
    })),
    unseen: { count: 3 },
    more: true,
  });

  expect(
    await phone.readInbox(`&max=2&before=${his.items[1]?.id}`),
  ).toMatchObject({ items: [{ title: "1" }], more: false });

  const hers = await other.readInbox();

  expect(hers).toMatchObject({ items: [], unseen: { count: 0 } });
  expect(hers.person).not.toBe(his.person);
});

test("nobody gets more than a hundred at once", async () => {
  const { phone } = await startInbox(103);
  const { items, more } = await phone.readInbox("&max=5000");

  expect(items).toHaveLength(100);
  expect(more).toBe(true);
}, 20_000);

test("settings hold only what this kind of person can switch off", async () => {
  const { phone, team } = startApp();
  const his = await phone.readSettings();

  expect(Object.keys(his.all).sort()).toEqual(["email", "inbox", "push"]);
  expect(his.each.orders).not.toHaveProperty("paymentFailed");
  expect(his.each.chat).toEqual({
    newMessage: { push: true, inbox: true, email: true },
  });

  const { person: _person, ...theirs } = await team.readSettings();

  expect(theirs).toEqual({
    all: { slack: true },
    each: { orders: { paymentFailed: { slack: true } } },
  });
});

test("one was read: no email for that one", async () => {
  const { phone, advance, outbox } = await startInbox(2);
  const [newest] = (await phone.readInbox()).items;

  expect(await phone.change({ type: "seen", which: newest })).toEqual({
    status: 200,
    body: { status: "done" },
  });
  await advance("2h");

  expect(outbox.email.map(({ content }) => content.subject)).toEqual(["1"]);
});

test("all read means all that this person could see: what came in the meantime still gets its email", async () => {
  const { phone, send, advance, outbox } = await startInbox(2);
  const [newest] = (await phone.readInbox()).items;

  await send(3);
  await phone.change({ type: "seen", which: "all", until: newest });

  expect(await phone.readInbox()).toMatchObject({
    items: [{ title: "3", seen: null }, { title: "2" }, { title: "1" }],
    unseen: { count: 1 },
  });

  await advance("2h");

  expect(outbox.email.map(({ content }) => content.subject)).toEqual(["3"]);
});

/** Two servers with one database. The clock of the first one is two seconds ahead. */
const startTwo = () => {
  const database = new MemoryDatabase();
  const served = pong.serve({ a: { counted } });

  const [fast, slow] = [2_000, 0].map((ahead) =>
    startWorld(served, {
      clock: new HeldClock(new Date(noon.getTime() + ahead)),
      database,
      people: { user: [bob] },
    }),
  );

  if (fast === undefined || slow === undefined) {
    throw new Error("There are two of them");
  }

  return {
    fast,
    slow,
    phone: openApp((request) => slow.respond(request, { as: { user: bob } })),
  };
};

test("all read, on two servers whose clocks are not the same: what came in the meantime still gets its email", async () => {
  const { fast, slow, phone } = startTwo();

  await fast.notify.a.counted({ to: bob, n: 1 }, none);
  await fast.advance("0m");

  const [newest] = (await phone.readInbox()).items;

  // One second later, and for the first server that is a second ago.
  await slow.advance("1s");
  await slow.notify.a.counted({ to: bob, n: 2 }, none);
  await slow.advance("0m");
  await phone.change({ type: "seen", which: "all", until: newest });

  expect(await phone.readInbox()).toMatchObject({
    items: [{ title: "2", seen: null }, { title: "1" }],
    unseen: { count: 1 },
  });
  await slow.advance("2h");

  expect(slow.outbox.email.map(({ content }) => content.subject)).toEqual([
    "2",
  ]);
});

test("two servers put something into one inbox at the same moment: one of them is the newest", async () => {
  const { fast, slow, phone } = startTwo();

  await slow.advance("2s");
  await slow.notify.a.counted({ to: bob, n: 1 }, none);
  await slow.notify.a.counted({ to: bob, n: 2 }, none);
  await Promise.all([fast.advance("0m"), slow.advance("0m")]);

  const { items } = await phone.readInbox();
  const [first, second] = items.map(({ sent }) => new Date(sent).getTime());

  expect(items).toHaveLength(2);
  expect(first).toBeGreaterThan(second ?? Infinity);
});

test("nobody marks what belongs to somebody else", async () => {
  const { phone, other, advance, outbox } = await startInbox(1);
  const [item] = (await phone.readInbox()).items;

  await other.change({ type: "seen", which: item });
  await other.change({ type: "seen", which: "all", until: item });
  await advance("2h");

  expect(outbox.email).toHaveLength(1);
});

test("a screen changes several switches at once, and all of them count", async () => {
  const { phone, person } = startApp();

  const { status } = await phone.change({
    type: "prefer",
    all: { inbox: false },
    each: { chat: { newMessage: { push: false, email: false } } },
  });

  expect(status).toBe(200);

  const { all, each } = await person({ user: bob }).settings();

  expect(all).toMatchObject({ inbox: false, push: true });
  expect(each.chat.newMessage).toEqual({
    push: false,
    inbox: true,
    email: false,
  });
});

test.each<{ what: string; all?: unknown; each?: unknown }>([
  { what: "urgent", each: { chat: { incomingCall: { push: false } } } },
  {
    what: "for another kind of person",
    each: { orders: { paymentFailed: { slack: false } } },
  },
  { what: "a name of nobody", each: { chat: { none: { push: false } } } },
  { what: "no name at all", each: { constructor: { name: { 0: true } } } },
  {
    what: "a channel that it does not have",
    each: { chat: { newMessage: { sms: false } } },
  },
  { what: "neither yes nor no", each: { chat: { newMessage: { push: 0 } } } },
  { what: "no switches", each: { chat: { newMessage: false } } },
  { what: "no names", each: { chat: false } },
  { what: "the big switch of a team", all: { slack: false } },
  { what: "a channel of nobody", all: { fax: false } },
  { what: "a list", all: [] },
  { what: "nothing", all: {} },
])(
  "one switch of several is refused, so none is changed: $what",
  async ({ all, each }) => {
    const { phone, person } = startApp();
    const before = await person({ user: bob }).settings();

    const right = {
      all: { email: false },
      each: { chat: { newMessage: { push: false } } },
    };

    const alone = await phone.change({ type: "prefer", all, each });

    expect(alone.status).toBe(400);
    expect(alone.body).toHaveProperty("error");

    if (JSON.stringify(all) !== "{}") {
      const mixed = await phone.change({
        type: "prefer",
        all: all ?? right.all,
        each: each ?? right.each,
      });

      expect(mixed.status).toBe(400);
    }

    expect(await person({ user: bob }).settings()).toEqual(before);
  },
);

test("an app that was installed before a rename still switches the same thing", async () => {
  const served = pong.serve(
    { letters: { fresh: counted } },
    { renamed: { "a.counted": "letters.fresh" } },
  );

  const { respond, person } = createTestPong(served, {
    now: noon,
    people: { user: [bob] },
  });

  const phone = openApp((request) => respond(request, { as: { user: bob } }));

  // Its screen reads the switch under the old name, and would break without it.
  expect((await phone.readSettings()).each).toEqual({
    a: { counted: { inbox: true, email: true } },
    letters: { fresh: { inbox: true, email: true } },
  });

  const { status } = await phone.change({
    type: "prefer",
    each: { a: { counted: { email: false } } },
  });

  expect(status).toBe(200);
  expect((await phone.readSettings()).each.a).toEqual({
    counted: { inbox: true, email: false },
  });
  expect((await person({ user: bob }).settings()).each).toEqual({
    letters: { fresh: { inbox: true, email: false } },
  });
});

test("somebody else has signed in since the page was opened: nothing is changed for them", async () => {
  const { phone, other, person } = startApp();
  const { person: before } = await phone.readSettings();

  const change = {
    type: "prefer",
    each: { chat: { newMessage: { push: false } } },
  };

  expect((await other.post({ person: before, ...change })).status).toBe(409);
  expect((await other.post(change)).status).toBe(400);
  expect((await person({ user: ann }).settings()).each.chat).toEqual({
    newMessage: { push: true, inbox: true, email: true },
  });
});

test("a form on another site cannot press a button here", async () => {
  const { phone } = await startInbox(1);
  const { person, items } = await phone.readInbox();
  const body = { person, type: "seen", which: "all", until: items[0] };

  for (const type of ["text/plain", "application/x-www-form-urlencoded", ""]) {
    expect((await phone.post(body, type)).status).toBe(415);
  }

  expect((await phone.readInbox()).unseen.count).toBe(1);
  expect(
    (await phone.post(body, "application/json; charset=utf-8")).status,
  ).toBe(200);
});

test("without preferences() no switch would do anything, so none can be changed", async () => {
  const bare = new Pong({
    store: memory(),
    channels,
    people,
    plugins: [],
    mode: "live",
  });

  const note = bare.notification({ ...hello, channels: { push: "now" } });

  const { respond } = createTestPong(bare.serve({ a: { note } }), {
    now: noon,
    people: { user: [bob] },
  });

  const phone = openApp((request) => respond(request, { as: { user: bob } }));

  const { status, body } = await phone.change({
    type: "prefer",
    each: { a: { note: { push: false } } },
  });

  expect(status).toBe(400);
  expect(JSON.stringify(body)).toContain("preferences()");
});

test("nobody on the way keeps an answer, because it belongs to one person", async () => {
  const { respond } = start();

  const { headers } = await respond(
    new Request("https://acme.example/pong?show=inbox"),
    { as: { user: bob } },
  );

  expect(headers.get("cache-control")).toBe("no-store");
  expect(headers.get("content-type")).toBe("application/json");
});

test.each([
  "",
  "?show=",
  "?show=all",
  "?show=inbox&max=0",
  "?show=inbox&max=x",
])("a question that makes no sense gets no answer: %j", async (search) => {
  const { phone } = startApp();

  expect((await phone.get(search)).status).toBe(400);
});

test.each([
  "",
  "{",
  "null",
  "[]",
  '"seen"',
  '{"type":"seen"}',
  '{"type":"seen","which":"all"}',
  '{"type":"seen","which":{"id":1}}',
  '{"type":"forget"}',
  '{"type":"prefer","each":[]}',
])("an order that makes no sense changes nothing: %j", async (text) => {
  const { phone } = await startInbox(1);
  const { person } = await phone.readInbox();

  // With the right person as well, so that it is refused for what it says.
  expect((await phone.post(text)).status).toBe(400);
  expect(
    (await phone.post(text.replace(/^\{"/, `{"person":"${person}","`))).status,
  ).toBe(400);
  expect((await phone.readInbox()).unseen.count).toBe(1);
});

test("only questions and orders, and nothing else", async () => {
  const { respond } = start();

  const { status, headers } = await respond(
    new Request("https://acme.example/pong", { method: "DELETE" }),
    { as: { user: bob } },
  );

  expect(status).toBe(405);
  expect(headers.get("allow")).toBe("GET, POST");
});
