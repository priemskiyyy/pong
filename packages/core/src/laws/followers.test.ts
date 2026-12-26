import { hello } from "src/laws/hello.fixture";
import { bob, none, noon, toUser } from "src/laws/people.fixture";
import { app, pong } from "src/sample/pong";
import { createTestPong } from "src/testing/createTestPong";
import type { Trouble } from "src/types/Trouble";
import { expect, test } from "vitest";

const startChain = (user = bob) => {
  const chain = pong.notification({
    ...hello,
    channels: {
      push: { unless: "sms" },
      sms: { unless: "email" },
      email: "now",
    },
  });

  const world = createTestPong(pong.serve({ a: { chain } }), {
    now: noon,
    people: { user: [user] },
  });

  return { ...world, chain: world.notify.a.chain };
};

const once = { to: bob, n: 1 };

test("email, or else sms, or else push: the email bounces and the sms is refused, so the push goes", async () => {
  const { chain, advance, outbox, confirm, next } = startChain();

  await chain(once, none);
  await advance("1m");

  next.sms("refused");
  await confirm.email(
    { id: `${outbox.email[0]?.id}` },
    { status: "address-gone" },
  );
  await advance("0s");

  const [found] = await chain.explain(once);

  expect(found?.channels.sms.at(-1)?.outcome).toEqual({
    status: "failed",
    reason: "refused",
  });
  expect(outbox.push).toHaveLength(1);
});

test("email, or else sms, or else push: the email bounces and there is no phone number, so the push goes", async () => {
  const { chain, advance, outbox, confirm } = startChain(
    toUser("bob", { sms: null }),
  );

  await chain(once, none);
  await advance("1m");
  await confirm.email(
    { id: `${outbox.email[0]?.id}` },
    { status: "address-gone" },
  );
  await advance("0s");

  expect(outbox.sms).toEqual([]);
  expect(outbox.push).toHaveLength(1);
});

test("email, or else sms, or else push: the email bounces and the sms arrives, so the push is still not needed", async () => {
  const { chain, advance, outbox, confirm } = startChain();

  await chain(once, none);
  await advance("1m");

  const [before] = await chain.explain(once);

  await confirm.email(
    { id: `${outbox.email[0]?.id}` },
    { status: "address-gone" },
  );
  await advance("1h");

  const [after] = await chain.explain(once);

  expect(outbox.sms).toHaveLength(1);
  expect(after?.channels.push).toEqual(before?.channels.push);
});

test("nobody knows if the push arrived, somebody sends it again by hand, and it is refused: now the sms goes", async () => {
  const code = pong.notification({
    ...hello,
    channels: { push: "now", sms: { unless: "push" } },
  });

  const { notify, advance, outbox, next } = createTestPong(
    pong.serve({ a: { code } }),
    { now: noon, people: { user: [bob] } },
  );

  next.push("timeout");
  await notify.a.code(once, none);
  await advance("1m");
  expect(outbox.sms).toEqual([]);

  next.push("address-gone");
  await notify.a.code(once, { ...none, only: ["push"] });
  await advance("0s");

  expect(outbox.sms).toHaveLength(1);
});

test.each([
  { push: "is refused", goes: true, name: "note", trouble: "refused" },
  { push: "has no address", goes: true, name: "note", tokens: [] },
  { push: "is switched off", goes: true, name: "note", wants: false },
  { push: "was never asked for", goes: true, name: "issue" },
  { push: "is taken by the provider", goes: false, name: "note" },
] satisfies {
  push: string;
  goes: boolean;
  name: "note" | "issue";
  trouble?: Trouble;
  tokens?: [];
  wants?: boolean;
}[])(
  "the push $push: the sms goes at once: $goes",
  async ({ goes, name, trouble, tokens, wants }) => {
    const channels = { push: "now", sms: { unless: "push" } } satisfies {
      push: "now";
      sms: { unless: "push" };
    };

    const note = pong.notification({ ...hello, channels });
    const issue = pong.notification({ ...hello, kind: "news", channels });

    const { notify, advance, outbox, next } = createTestPong(
      pong.serve({ a: { note, issue } }),
      {
        now: noon,
        people: {
          user: [toUser("bob", tokens === undefined ? {} : { push: tokens })],
        },
      },
    );

    if (trouble !== undefined) {
      next.push(trouble);
    }

    if (wants !== undefined) {
      await notify.a.note.prefer({ to: bob, channels: { push: wants } });
    }

    await notify.a.issue.prefer({ to: bob, channels: { sms: true } });
    await notify.a[name](once, none);
    await advance("0s");

    expect(outbox.sms).toHaveLength(goes ? 1 : 0);
  },
);

test("the push is refused after a while: the sms goes at that moment", async () => {
  const note = pong.notification({
    ...hello,
    channels: { push: "now", sms: { unless: "push" } },
  });

  const { notify, advance, outbox, next } = createTestPong(
    pong.serve({ a: { note } }),
    { now: noon, people: { user: [bob] } },
  );

  next.push("busy");
  await notify.a.note(once, none);
  await advance("0s");
  next.push("refused");
  await advance("5m");

  expect(outbox.sms.map(({ at }) => at)).toEqual([
    new Date("2026-12-23T12:00:30Z"),
  ]);
});

test("the email arrives, and later somebody says it is spam: no sms", async () => {
  const note = pong.notification({
    ...hello,
    channels: { email: "now", sms: { unless: "email" } },
  });

  const { notify, advance, outbox, confirm } = createTestPong(
    pong.serve({ a: { note } }),
    { now: noon, people: { user: [bob] } },
  );

  await notify.a.note(once, none);
  await advance("1m");
  await confirm.email(
    { id: `${outbox.email[0]?.id}` },
    { status: "complained" },
  );
  await advance("1h");

  expect(outbox.sms).toEqual([]);
});

test("the provider says that they wanted no more of it: this time nothing arrived, so the sms goes out, and the next one goes there at once", async () => {
  const note = pong.notification({
    ...hello,
    channels: { email: "now", sms: { unless: "email" } },
  });

  const { notify, advance, outbox, next } = createTestPong(
    pong.serve({ a: { note } }),
    { now: noon, people: { user: [bob] } },
  );

  next.email("unwanted");
  await notify.a.note(once, none);
  await advance("2h");
  await notify.a.note({ ...once, n: 2 }, none);
  await advance("2h");

  expect(outbox.email).toEqual([]);
  expect(outbox.sms).toHaveLength(2);
});

const createChat = (within: "5m") =>
  pong.notification({
    ...hello,
    group: { by: () => "all", within },
    expires: "2m",
    channels: {
      sms: {
        when: { unless: "push" },
        content: ({ all }) => ({ text: all.map(({ n }) => n).join("+") }),
      },
      push: "now",
    },
    content: ({ all }) => ({
      title: all.map(({ n }) => n).join("+"),
      text: "",
      opens: app.signIn({}),
    }),
  });

test("the second push of a group is refused at the end of its window: it is not too late for the sms", async () => {
  const chat = createChat("5m");

  const { notify, advance, outbox, next } = createTestPong(
    pong.serve({ a: { chat } }),
    { now: noon, people: { user: [bob] } },
  );

  await notify.a.chat({ to: bob, n: 1 }, none);
  await advance("1m");
  await notify.a.chat({ to: bob, n: 2 }, none);
  await advance("2m");
  next.push("refused");
  await advance("10m");

  expect(outbox.push.map(({ content }) => content.title)).toEqual(["1"]);
  expect(outbox.sms.map(({ content }) => content.text)).toEqual(["2"]);
});

test("nobody knows if the pushes of two messages arrived: each sms goes when its own push fails, and only then", async () => {
  const chat = pong.notification({
    ...hello,
    group: { by: () => "all", within: "5m" },
    channels: {
      push: "now",
      sms: {
        when: { unless: "push" },
        content: ({ n, count }) => ({ text: `${n}, ${count} in all` }),
      },
    },
  });

  const { notify, advance, outbox, next } = createTestPong(
    pong.serve({ a: { chat } }),
    { now: noon, people: { user: [bob] } },
  );

  const second = { to: bob, n: 2 };

  next.push("timeout");
  await notify.a.chat(once, none);
  await notify.a.chat(second, none);
  await advance("10m");

  const [before] = await notify.a.chat.explain(second);

  next.push("refused");
  await notify.a.chat(once, { ...none, only: ["push"] });
  await advance("10m");

  const listTexts = () => outbox.sms.map(({ content }) => content.text);

  expect(listTexts()).toEqual(["1, 1 in all"]);
  expect(await notify.a.chat.explain(second)).toEqual([before]);

  next.push("refused");
  await notify.a.chat(second, { ...none, only: ["push"] });
  await advance("10m");

  expect(listTexts()).toEqual(["1, 1 in all", "2, 1 in all"]);
});
