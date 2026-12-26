import { secret } from "src/index";
import { hello } from "src/laws/hello.fixture";
import {
  ann,
  bob,
  design,
  none,
  noon,
  toMessage,
  toUser,
} from "src/laws/people.fixture";
import { start } from "src/laws/start.fixture";
import { app, pong } from "src/sample/pong";
import { createTestPong } from "src/testing/createTestPong";
import { expect, test } from "vitest";
import { z } from "zod";

test("push and inbox now, the email an hour later", async () => {
  const { notify, advance, outbox } = start();

  await notify.chat.newMessage(
    { to: bob, message: toMessage("m1"), room: design },
    none,
  );
  await advance("1m");

  expect(outbox.push.map(({ content }) => content)).toEqual([
    { title: "Ann in Design", body: "See you at five?" },
  ]);
  expect(outbox.inbox).toHaveLength(1);
  expect(outbox.email).toEqual([]);

  await advance("1h");

  expect(outbox.email.map(({ content }) => content.subject)).toEqual([
    "Ann in Design",
  ]);
});

test("no email if he saw it", async () => {
  const { notify, advance, outbox } = start();
  const { newMessage } = notify.chat;

  await newMessage({ to: bob, message: toMessage("m1"), room: design }, none);
  await advance("30m");
  await newMessage.seen({ to: bob, room: design });
  await advance("2h");

  expect(outbox.email).toEqual([]);

  const [found] = await newMessage.explain({
    to: bob,
    message: toMessage("m1"),
  });

  expect(found?.channels.email.at(-1)?.outcome).toEqual({
    status: "dropped",
    by: "seen",
  });
});

test("the code goes by sms only without an email, and is never in the common text", async () => {
  const { notify, advance, outbox } = start({
    users: [bob, toUser("ann", { email: null })],
  });

  await notify.account.signInCode(
    { to: [bob, ann], attempt: { id: "a" }, code: "123456" },
    none,
  );
  await advance("1m");

  expect(outbox.email).toHaveLength(1);
  expect(outbox.sms.map(({ content }) => content.text)).toEqual([
    "123456 is your code",
  ]);

  const [found] = await notify.account.signInCode.explain({
    to: bob,
    attempt: { id: "a" },
  });

  expect(found?.channels.sms.at(-1)?.outcome).toEqual({
    status: "skipped",
    reason: "not-needed",
  });
});

test("push, or else sms, or else email: always exactly one", async () => {
  const chain = pong.notification({
    ...hello,
    channels: {
      push: "now",
      sms: { unless: "push" },
      email: { unless: "sms" },
    },
  });

  const noPush = toUser("noPush", { push: [] });
  const onlyEmail = toUser("onlyEmail", { push: [], sms: null });
  const users = [bob, noPush, onlyEmail];

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { chain } }),
    { now: noon, people: { user: users } },
  );

  await notify.a.chain({ to: users, n: 1 }, none);
  await advance("5m");

  expect(outbox.push.map(({ address }) => address)).toEqual(bob.addresses.push);
  expect(outbox.sms.map(({ address }) => address)).toEqual([
    noPush.addresses.sms,
  ]);
  expect(outbox.email.map(({ address }) => address)).toEqual([
    onlyEmail.addresses.email,
  ]);
});

test("they are looking at the chat right now: no push", async () => {
  const message = pong.notification({
    ...hello,
    channels: { push: { after: "5s", unless: "seen" }, inbox: "now" },
  });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { message } }),
    { now: noon, people: { user: [bob, ann] } },
  );

  await notify.a.message({ to: [bob, ann], n: 1 }, none);
  await advance("2s");
  await notify.a.message.seen({ to: bob, n: 1 });
  await advance("1m");

  expect(outbox.push.map(({ address }) => address)).toEqual(ann.addresses.push);
});

test("the email with the code bounces two minutes later: now the sms goes out", async () => {
  const code = pong.notification({
    ...hello,
    kind: "urgent",
    data: { code: secret(z.string()) },
    channels: {
      email: "now",
      sms: {
        when: { unless: "email" },
        content: ({ code }) => ({ text: code }),
      },
    },
    content: () => ({ title: "Code", text: "", opens: app.signIn({}) }),
  });

  const { notify, advance, outbox, confirm } = createTestPong(
    pong.serve({ account: { code } }),
    { now: noon, people: { user: [bob] } },
  );

  await notify.account.code({ to: bob, code: "42" }, none);
  await advance("2m");

  expect(outbox.sms).toEqual([]);

  const [email] = outbox.email;

  expect(
    await confirm.email({ id: `${email?.id}` }, { status: "address-gone" }),
  ).toEqual({ status: "recorded" });

  await advance("1s");

  expect(outbox.sms.map(({ content }) => content.text)).toEqual(["42"]);
  expect(
    await confirm.email({ id: "nobody" }, { status: "delivered" }),
  ).toEqual({ status: "unknown-message" });
});

test("the code did not arrive: send the same one by sms instead, but never twice", async () => {
  const code = pong.notification({
    ...hello,
    kind: "urgent",
    data: { attempt: z.string(), code: secret(z.string()) },
    channels: {
      email: "now",
      sms: {
        when: { unless: "email" },
        content: ({ code }) => ({ text: code }),
      },
    },
  });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ account: { code } }),
    { now: noon, people: { user: [bob] } },
  );

  const again = { to: bob, attempt: "a", code: "42" };

  await notify.account.code(again, none);
  await advance("1m");

  expect(outbox.email).toHaveLength(1);
  expect(outbox.sms).toEqual([]);
  expect(
    await notify.account.code(again, { tx: "none", only: ["sms"] }),
  ).toMatchObject({ status: "queued" });
  expect(
    await notify.account.code(again, { tx: "none", only: ["sms"] }),
  ).toMatchObject({ status: "duplicate" });

  await advance("1m");

  expect(outbox.email).toHaveLength(1);
  expect(outbox.sms.map(({ content }) => content.text)).toEqual(["42"]);

  await notify.account.code(
    { ...again, attempt: "b" },
    { tx: "none", only: ["sms"] },
  );
  await advance("1m");

  expect(outbox.email).toHaveLength(1);
  expect(outbox.sms).toHaveLength(2);
});
