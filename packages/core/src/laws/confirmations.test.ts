import { hello } from "src/laws/hello.fixture";
import { bob, none, noon } from "src/laws/people.fixture";
import { app, pong } from "src/sample/pong";
import { createTestPong } from "src/testing/createTestPong";
import type { Confirmation } from "src/types/Confirmation";
import { expect, test } from "vitest";

const startCode = () => {
  const code = pong.notification({
    ...hello,
    kind: "urgent",
    channels: {
      email: "now",
      sms: {
        when: { unless: "email" },
        content: ({ n }) => ({ text: `${n}` }),
      },
    },
    content: () => ({ title: "Code", text: "", opens: app.signIn({}) }),
  });

  const world = createTestPong(pong.serve({ account: { code } }), {
    now: noon,
    people: { user: [bob] },
  });

  return { ...world, code: world.notify.account.code };
};

const one = { to: bob, n: 1 };

test("somebody asked for the sms by hand, and then the email bounces: still one sms", async () => {
  const { code, advance, outbox, confirm } = startCode();

  await code(one, none);
  await advance("1m");
  await code(one, { ...none, only: ["sms"] });
  await advance("1m");
  await confirm.email(
    { id: `${outbox.email[0]?.id}` },
    { status: "address-gone" },
  );
  await advance("1m");

  expect(outbox.sms).toHaveLength(1);
});

test("a late word about the first email changes nothing about the second one", async () => {
  const { code, advance, outbox, confirm } = startCode();

  await code(one, none);
  await advance("1m");

  const first = { id: `${outbox.email[0]?.id}` };

  await confirm.email(first, { status: "refused" });
  await advance("1m");
  await code(one, { ...none, only: ["email"] });
  await code.seen(one);
  await confirm.email(first, { status: "delivered" });

  const [found] = await code.explain(one);

  expect(found?.channels.email.at(-1)?.outcome).toEqual({
    status: "dropped",
    by: "seen",
  });
});

test("a late bounce of the first email does not undo that the second one was taken", async () => {
  const { code, advance, outbox, confirm } = startCode();

  await code(one, none);
  await advance("1m");

  const first = { id: `${outbox.email[0]?.id}` };

  await confirm.email(first, { status: "refused" });
  await advance("1m");
  await code(one, { ...none, only: ["email"] });
  await advance("1m");
  await confirm.email(first, { status: "address-gone" });

  const [found] = await code.explain(one);

  expect(found?.channels.email.at(-1)?.outcome).toMatchObject({
    status: "submitted",
  });
  expect(await code(one, { ...none, only: ["email"] })).toMatchObject({
    status: "duplicate",
  });
});

test("a late bounce of the first email does not wake the sms, because the second one was taken", async () => {
  const { code, advance, outbox, confirm } = startCode();

  await code(one, none);
  await advance("1m");

  const first = { id: `${outbox.email[0]?.id}` };

  await confirm.email(first, { status: "refused" });
  await code(one, { ...none, only: ["email"] });
  await advance("1m");

  const before = await code.explain(one);

  await confirm.email(first, { status: "address-gone" });

  expect(await code.explain(one)).toEqual(before);
  expect(before[0]?.channels.sms.at(-1)?.outcome).toEqual({
    status: "skipped",
    reason: "not-needed",
  });
});

test("the email bounces: explain says at once that the sms is coming", async () => {
  const { code, advance, outbox, confirm } = startCode();

  await code(one, none);
  await advance("1m");
  await confirm.email(
    { id: `${outbox.email[0]?.id}` },
    { status: "address-gone" },
  );

  const [found] = await code.explain(one);

  expect(found?.channels.sms.at(-1)?.outcome).toEqual({
    status: "pending",
    until: new Date(noon.getTime() + 60_000),
  });
});

test("one of two was sent by hand, and then their email bounces: only the other one goes by sms", async () => {
  const chat = pong.notification({
    ...hello,
    group: { by: () => "all", within: "5m" },
    channels: {
      email: "now",
      sms: {
        when: { unless: "email" },
        content: ({ n, count }) => ({ text: `${n}, ${count} in all` }),
      },
    },
  });

  const { notify, advance, outbox, confirm } = createTestPong(
    pong.serve({ inbox: { chat } }),
    { now: noon, people: { user: [bob] } },
  );

  await notify.inbox.chat({ to: bob, n: 1 }, none);
  await notify.inbox.chat({ to: bob, n: 2 }, none);
  await advance("10m");
  await notify.inbox.chat({ to: bob, n: 1 }, { ...none, only: ["sms"] });
  await advance("10m");

  expect(outbox.email).toHaveLength(1);

  await confirm.email(
    { id: `${outbox.email[0]?.id}` },
    { status: "address-gone" },
  );
  await advance("10m");

  expect(outbox.sms.map(({ content }) => content.text)).toEqual([
    "1, 1 in all",
    "2, 1 in all",
  ]);
});

test("some providers say delivered after a bounce: the bounce is what counts", async () => {
  const { code, advance, outbox, confirm } = startCode();

  await code(one, none);
  await advance("1m");

  const email = { id: `${outbox.email[0]?.id}` };

  await confirm.email(email, { status: "address-gone" });
  await confirm.email(email, { status: "delivered" });

  const [found] = await code.explain(one);

  expect(found?.channels.email.at(-1)?.outcome).toEqual({
    status: "failed",
    reason: "address-gone",
  });
});

test("the email is read, and bounces for another address after that: no sms", async () => {
  const { code, advance, outbox, confirm } = startCode();

  await code(one, none);
  await advance("1m");
  await code.seen(one);
  await confirm.email(
    { id: `${outbox.email[0]?.id}` },
    { status: "address-gone" },
  );
  await advance("5m");

  expect(outbox.sms).toEqual([]);
});

test("the email bounces when the code is useless anyway: no sms, and explain does not pretend that one was tried", async () => {
  const { code, advance, outbox, confirm } = startCode();

  await code(one, none);
  await advance("10m");
  await confirm.email(
    { id: `${outbox.email[0]?.id}` },
    { status: "address-gone" },
  );
  await advance("5m");

  const [found] = await code.explain(one);

  expect(outbox.sms).toEqual([]);
  expect(found?.channels.sms.at(-1)?.outcome).toEqual({
    status: "skipped",
    reason: "not-needed",
  });
});

test.each<{ name: string; words: Confirmation["status"][] }>([
  {
    name: "bounces, and then it is spam",
    words: ["address-gone", "complained"],
  },
  {
    name: "is spam, and then it bounces",
    words: ["complained", "address-gone"],
  },
  { name: "is refused, because it was spam before", words: ["unwanted"] },
  {
    name: "is refused for that, and somebody says that it arrived",
    words: ["unwanted", "delivered"],
  },
  {
    name: "is refused for that, and then it bounces as well",
    words: ["unwanted", "refused"],
  },
])(
  "the email $name: it did not arrive and they want no more of it, so the code goes by sms",
  async ({ words }) => {
    const { code, advance, outbox, confirm } = startCode();

    await code(one, none);
    await advance("1m");

    for (const status of words) {
      await confirm.email({ id: `${outbox.email[0]?.id}` }, { status });
    }

    await advance("1m");

    const [found] = await code.explain(one);

    expect(outbox.sms).toHaveLength(1);
    expect(found?.channels.email.at(-1)?.outcome).toEqual({
      status: "failed",
      reason: "unwanted",
    });
  },
);
