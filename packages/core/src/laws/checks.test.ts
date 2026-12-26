import { entity, secret } from "src/index";
import { hello } from "src/laws/hello.fixture";
import {
  ann,
  bob,
  design,
  none,
  noon,
  planned,
  toMessage,
} from "src/laws/people.fixture";
import { start } from "src/laws/start.fixture";
import { app, pong } from "src/sample/pong";
import { createTestPong } from "src/testing/createTestPong";
import { expect, test } from "vitest";
import { z } from "zod";

test("not allowed to see it: nothing is sent", async () => {
  const { notify, advance, outbox } = start();

  await notify.chat.newMessage(
    { to: bob, message: toMessage("hidden"), room: design },
    none,
  );
  await advance("2h");

  expect([...outbox.push, ...outbox.inbox, ...outbox.email]).toEqual([]);

  const [found] = await notify.chat.newMessage.explain({
    to: bob,
    message: toMessage("hidden"),
  });

  expect(found?.channels.push.at(-1)?.outcome).toEqual({
    status: "dropped",
    by: "access",
  });
});

test("already deleted: nothing is sent", async () => {
  const { notify, advance, outbox } = start();

  await notify.chat.newMessage(
    { to: bob, message: toMessage("deleted"), room: design },
    none,
  );
  await advance("2h");

  expect([...outbox.push, ...outbox.inbox, ...outbox.email]).toEqual([]);
});

test("billing: remind after three days, but only if it is still unpaid", async () => {
  const paid = { id: "paid", open: true, total: 5 };
  const unpaid = { id: "unpaid", open: true, total: 9 };

  const invoice = entity({
    id: z.string(),
    load: async (ids) => [paid, unpaid].filter(({ id }) => ids.includes(id)),
  });

  const overdue = pong.notification({
    ...hello,
    data: { invoice },
    relevant: ({ invoice }) => invoice.open,
    channels: { email: "now" },
    content: ({ invoice }) => ({
      title: `${invoice.total} €`,
      text: "",
      opens: app.signIn({}),
    }),
  });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ billing: { overdue } }),
    { now: noon, people: { user: [bob] } },
  );

  for (const invoice of [paid, unpaid]) {
    await notify.billing.overdue(
      { to: bob, invoice },
      planned("2026-12-26T12:00:00Z"),
    );
  }

  paid.open = false;
  await advance("4d");

  expect(outbox.email.map(({ content }) => content.subject)).toEqual(["9 €"]);

  const [found] = await notify.billing.overdue.explain({
    to: bob,
    invoice: paid,
  });

  expect(found?.channels.email.at(-1)?.outcome).toEqual({
    status: "dropped",
    by: "relevant",
  });
});

test("one chat is muted", async () => {
  const message = pong.notification({
    ...hello,
    data: { room: z.object({ id: z.string(), muted: z.array(z.string()) }) },
    relevant: ({ to, room }) => !room.muted.includes(to.id),
    channels: { push: "now" },
  });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { message } }),
    { now: noon, people: { user: [bob, ann] } },
  );

  await notify.a.message(
    { to: [bob, ann], room: { id: "r", muted: ["bob"] } },
    none,
  );
  await advance("1m");

  expect(outbox.push.map(({ address }) => address)).toEqual(ann.addresses.push);
});

test("a channel that may not carry secrets never receives the secret, whatever the types say", async () => {
  const received: unknown[] = [];

  const leak = pong.notification({
    ...hello,
    kind: "urgent",
    data: { code: secret(z.string()) },
    channels: {
      push: {
        content: (message) => {
          received.push(message);

          return { title: "", body: "" };
        },
      },
    },
  });

  const { notify, advance } = createTestPong(pong.serve({ a: { leak } }), {
    now: noon,
    people: { user: [bob] },
  });

  await notify.a.leak({ to: bob, code: "123456" }, none);
  await advance("1m");

  expect(received).toHaveLength(1);
  expect(received).toEqual([expect.not.objectContaining({ code: "123456" })]);
  expect(JSON.stringify(received)).not.toContain("123456");
});

test("a transform inside a secret, and in the group", async () => {
  const code = pong.notification({
    ...hello,
    kind: "urgent",
    data: { code: secret(z.string().transform((plain) => `${plain}!`)) },
    channels: { sms: { content: ({ code }) => ({ text: code }) } },
  });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { code } }),
    { now: noon, people: { user: [bob] } },
  );

  await notify.a.code({ to: bob, code: "42" }, none);
  await advance("1m");

  expect(outbox.sms.map(({ content }) => content.text)).toEqual(["42!"]);
});

test("a schema that changes its value", async () => {
  const length = pong.notification({
    ...hello,
    data: { size: z.string().transform((text) => text.length) },
    channels: { push: "now" },
    content: ({ size }) => ({
      title: `${size + 1}`,
      text: "",
      opens: app.signIn({}),
    }),
  });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { length } }),
    { now: noon, people: { user: [bob] } },
  );

  await notify.a.length({ to: bob, size: "four" }, none);
  await advance("1m");

  expect(outbox.push.map(({ content }) => content.title)).toEqual(["5"]);
});
