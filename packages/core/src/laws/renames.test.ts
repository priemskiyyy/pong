import { HeldClock } from "src/engine/time/HeldClock";
import { consent, memory, Pong } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { bob, none, noon } from "src/laws/people.fixture";
import { createPost, postPeople, toPostUser } from "src/laws/small.fixture";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import { startWorld } from "src/testing/startWorld";
import { expect, test } from "vitest";

const start = () => {
  const { post, received } = createPost();

  const app = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [consent({ url: "https://acme.com/leave" })],
    mode: "live",
  });

  const options = {
    clock: new HeldClock(noon),
    database: new MemoryDatabase(),
    people: { user: [toPostUser(bob.id)] },
    isLive: true,
  };

  return { app, received, options };
};

test("the link to leave from before a rename still means no", async () => {
  const { app, received, options } = start();

  const issue = app.notification({
    ...hello,
    kind: "news",
    channels: { post: "now" },
  });

  const before = startWorld(app.serve({ account: { issue } }), options);

  const after = startWorld(
    app.serve(
      { letters: { weekly: issue } },
      { renamed: { "account.issue": "letters.weekly" } },
    ),
    options,
  );

  const yes = { to: bob, channels: { post: true } };

  await before.notify.account.issue.prefer(yes);
  await before.notify.account.issue({ to: bob, n: 1 }, none);
  await before.advance("1m");
  await after.notify.letters.weekly.prefer(yes);

  const link = new URL(`${received[0]?.unsubscribe}`);

  expect(await after.unsubscribe(`${link.searchParams.get("token")}`)).toEqual({
    status: "done",
  });

  await after.notify.letters.weekly({ to: bob, n: 2 }, none);
  await after.advance("1m");

  expect(received).toHaveLength(1);
});

test("renamed twice: a group stays one thread at the provider", async () => {
  const { app, received, options } = start();

  const chat = app.notification({
    ...hello,
    group: { by: () => "all", within: "1m" },
    channels: { post: "now" },
  });

  const first = startWorld(app.serve({ a: { one: chat } }), options);

  const second = startWorld(
    app.serve({ a: { two: chat } }, { renamed: { "a.one": "a.two" } }),
    options,
  );

  const third = startWorld(
    app.serve(
      { a: { three: chat } },
      { renamed: { "a.one": "a.three", "a.two": "a.three" } },
    ),
    options,
  );

  await first.notify.a.one({ to: bob, n: 1 }, none);
  await first.advance("5m");
  await second.notify.a.two({ to: bob, n: 2 }, none);
  await second.advance("5m");
  await third.notify.a.three({ to: bob, n: 3 }, none);
  await third.advance("5m");

  expect(received).toHaveLength(3);
  expect(new Set(received.map(({ group }) => group?.id)).size).toBe(1);
});
