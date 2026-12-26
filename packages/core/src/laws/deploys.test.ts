import { HeldClock } from "src/engine/time/HeldClock";
import { hello } from "src/laws/hello.fixture";
import { bob, none, noon } from "src/laws/people.fixture";
import { app, pong } from "src/sample/pong";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import { startWorld } from "src/testing/startWorld";
import { expect, test } from "vitest";
import { z } from "zod";

/** The database outlives a deploy. The app does not. */
const createWorldOptions = () => ({
  clock: new HeldClock(noon),
  people: { user: [bob] },
  database: new MemoryDatabase(),
});

test("a new field with a default, added while messages wait", async () => {
  const options = createWorldOptions();
  const old = pong.notification({ ...hello, channels: { push: "now" } });

  const fresh = pong.notification({
    ...hello,
    data: { ...hello.data, extra: z.string().default("fine") },
    channels: { push: "now" },
    content: ({ extra }) => ({ title: extra, text: "", opens: app.signIn({}) }),
  });

  const before = startWorld(pong.serve({ a: { changed: old } }), options);
  const after = startWorld(pong.serve({ a: { changed: fresh } }), options);

  await before.notify.a.changed({ to: bob, n: 1 }, none);
  await after.advance("1m");

  expect(after.outbox.push.map(({ content }) => content.title)).toEqual([
    "fine",
  ]);
});

test("another time counts from the next message on, and another rule at once", async () => {
  const options = createWorldOptions();

  const late = pong.notification({
    ...hello,
    channels: { email: { after: "1h", unless: "seen" } },
    expires: "2h",
  });

  const later = pong.notification({
    ...hello,
    channels: { email: { after: "5h", unless: "seen" } },
    expires: "3d",
    relevant: ({ n }) => n !== 2,
  });

  const before = startWorld(pong.serve({ a: { changed: late } }), options);
  const after = startWorld(pong.serve({ a: { changed: later } }), options);

  await before.notify.a.changed({ to: bob, n: 1 }, none);
  await before.notify.a.changed({ to: bob, n: 2 }, none);
  await after.notify.a.changed({ to: bob, n: 3 }, none);
  await after.advance("1h");

  expect(after.outbox.email).toHaveLength(1);

  const [old] = await after.notify.a.changed.explain({ to: bob, n: 2 });

  expect(old?.channels.email.at(-1)?.outcome).toEqual({
    status: "dropped",
    by: "relevant",
  });

  await after.advance("4h");

  expect(
    after.outbox.email.map(({ at }) => at.getTime() - noon.getTime()),
  ).toEqual([1, 5].map((hours) => hours * 60 * 60_000));
});

test("renamed: what waits is still sent, and what was switched off stays off", async () => {
  const options = createWorldOptions();

  const both = pong.notification({
    ...hello,
    data: { title: z.string() },
    channels: { push: "now", inbox: "now" },
    content: ({ title }) => ({ title, text: "", opens: app.signIn({}) }),
  });

  const before = startWorld(pong.serve({ a: { old: both } }), options);

  const after = startWorld(
    pong.serve({ b: { fresh: both } }, { renamed: { "a.old": "b.fresh" } }),
    options,
  );

  await before.notify.a.old.prefer({ to: bob, channels: { push: false } });
  await before.notify.a.old({ to: bob, title: "waiting" }, none);
  await after.advance("1m");
  await after.notify.b.fresh({ to: bob, title: "new" }, none);
  await after.advance("1m");

  expect(after.outbox.inbox.map(({ content }) => content.title)).toEqual([
    "waiting",
    "new",
  ]);
  expect(after.outbox.push).toEqual([]);
});

test("a deploy changed a notification, and removed another, while messages were waiting", async () => {
  const options = createWorldOptions();

  const base = pong.notification({
    ...hello,
    channels: { email: { after: "1h", unless: "seen" } },
  });

  const changed = pong.notification({
    ...hello,
    data: { other: z.number() },
    channels: { email: { after: "1h", unless: "seen" } },
  });

  const before = startWorld(
    pong.serve({ a: { one: base, two: base } }),
    options,
  );

  const after = startWorld(pong.serve({ a: { one: changed } }), options);

  await before.notify.a.one({ to: bob, n: 1 }, none);
  await before.notify.a.two({ to: bob, n: 1 }, none);
  await after.advance("2h");

  expect(after.outbox.email).toEqual([]);

  for (const explain of [
    before.notify.a.one.explain,
    before.notify.a.two.explain,
  ]) {
    const [found] = await explain({ to: bob, n: 1 });

    expect(found?.channels.email.at(-1)?.outcome).toEqual({
      status: "failed",
      reason: "outdated",
    });
  }
});

test("renamed twice: what somebody chose last counts", async () => {
  const options = createWorldOptions();
  const note = pong.notification({ ...hello, channels: { push: "now" } });

  const first = startWorld(pong.serve({ a: { one: note } }), options);

  const second = startWorld(
    pong.serve({ a: { two: note } }, { renamed: { "a.one": "a.two" } }),
    options,
  );

  const third = startWorld(
    pong.serve(
      { a: { three: note } },
      { renamed: { "a.one": "a.three", "a.two": "a.three" } },
    ),
    options,
  );

  await first.notify.a.one.prefer({ to: bob, channels: { push: true } });
  await second.notify.a.two.prefer({ to: bob, channels: { push: false } });
  await third.notify.a.three({ to: bob, n: 1 }, none);
  await third.advance("1m");

  expect(third.outbox.push).toEqual([]);
});

test("email, or else sms, and a deploy takes the email away: the sms of a code goes before it is useless", async () => {
  const options = createWorldOptions();
  const kind: "urgent" = "urgent";

  const old = pong.notification({
    ...hello,
    kind,
    channels: { email: "now", sms: { unless: "email" } },
  });

  const fresh = pong.notification({ ...hello, kind, channels: { sms: "now" } });
  const before = startWorld(pong.serve({ a: { code: old } }), options);
  const after = startWorld(pong.serve({ a: { code: fresh } }), options);

  await before.notify.a.code({ to: bob, n: 1 }, none);
  await after.advance("1d");

  const [found] = await before.notify.a.code.explain({ to: bob, n: 1 });

  expect(found?.channels.email.at(-1)?.outcome).toEqual({
    status: "failed",
    reason: "outdated",
  });
  expect(after.outbox.sms).toHaveLength(1);
});
