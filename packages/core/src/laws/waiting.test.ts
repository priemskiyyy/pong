import { HeldClock } from "src/engine/time/HeldClock";
import { channel, memory, plugin, Pong } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { bob, none, noon, planned } from "src/laws/people.fixture";
import { pong } from "src/sample/pong";
import { createTestPong } from "src/testing/createTestPong";
import { startWorld } from "src/testing/startWorld";
import type { Answer } from "src/types/Answer";
import { expect, test, vi } from "vitest";
import { z } from "zod";

const people = { user: [bob] };
const group = { by: () => "all", within: "5m" } satisfies Group;

type Group = { by: () => string; within: "5m" };

const toTimes = (sent: { at: Date }[]) =>
  sent.map(({ at }) => at.toISOString().slice(11, 19));

test("the email bounced, and the app moves the sms to three o'clock: a second word about the email does not send it earlier", async () => {
  const both = pong.notification({
    ...hello,
    channels: { email: "now", sms: { unless: "email" } },
  });

  const { notify, advance, outbox, confirm } = createTestPong(
    pong.serve({ a: { both } }),
    { now: noon, people },
  );

  const message = { to: bob, n: 1 };

  await notify.a.both(message, none);
  await advance("0s");

  const { id = "" } = outbox.email[0] ?? {};

  await confirm.email({ id }, { status: "refused" });
  await notify.a.both(message, planned("2026-12-23T15:00:00Z"));
  await advance("1m");
  // First the mailbox was full, and then there is none.
  await confirm.email({ id }, { status: "address-gone" });
  await advance("1d");

  expect(toTimes(outbox.sms)).toEqual(["15:00:00"]);
});

test("the provider of the sms wants a pause of half an hour: another message of the group does not make it shorter", async () => {
  const clock = new HeldClock(noon);
  const asked: string[] = [];

  const create = (send: (title: string) => Answer) =>
    channel({
      address: z.object({ token: z.string() }).array().or(z.string()),
      content: ({ title }) => ({ title }),
      send: async ({ content }) => send(content.title),
    });

  const own = new Pong({
    store: memory(),
    channels: {
      push: create(() => ({ status: "rejected", reason: "refused" })),
      sms: create((title) => {
        asked.push(`${title}: ${(clock.now() - noon.getTime()) / 60_000}`);

        if (asked.length === 1) {
          return { status: "busy", after: "30m" };
        }

        return { status: "submitted" };
      }),
    },
    people: { user: async () => [{ ...bob, addresses }] },
    plugins: [plugin({ name: "listening", after: () => {} })],
    mode: "live",
  });

  const addresses = { push: "p", sms: "s" };

  const chat = own.notification({
    ...hello,
    channels: { push: "now", sms: { unless: "push" } },
    group,
    content: ({ all }) => ({
      ...hello.content(),
      title: all.map(({ n }) => n).join("+"),
    }),
  });

  const { notify, advance } = startWorld(own.serve({ a: { chat } }), {
    clock,
    people: { user: [{ ...bob, addresses }] },
    isLive: true,
  });

  await notify.a.chat({ to: bob, n: 1 }, none);
  await advance("1m");
  await notify.a.chat({ to: bob, n: 2 }, none);
  await advance("2h");

  expect(asked).toEqual(["1: 0", "1+2: 30"]);
});

test("nobody can write the sms for twenty seconds, and three more messages come in: that is one try for the first one, and not four", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});

  let isDown = true;

  const chat = pong.notification({
    ...hello,
    channels: {
      push: "now",
      sms: {
        when: { unless: "push" },
        content: ({ all }) => {
          if (isDown) {
            throw new Error("The database of the app is away");
          }

          return { text: all.map(({ n }) => n).join("+") };
        },
      },
    },
    group,
  });

  // No phone for a push, so every sms has to go.
  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { chat } }),
    {
      now: noon,
      people: { user: [{ ...bob, addresses: { ...bob.addresses, push: [] } }] },
    },
  );

  for (const n of [1, 2, 3, 4]) {
    await notify.a.chat({ to: bob, n }, none);
    await advance("5s");
  }

  isDown = false;
  await advance("1d");

  expect(outbox.sms.map(({ content }) => content.text)).toEqual(["1+2+3+4"]);
  expect(toTimes(outbox.sms)).toEqual(["12:01:00"]);
});

test("one sms of a chat is moved to 12:12, and another one joins it: when the email of that one arrives, the first one still waits", async () => {
  const chat = pong.notification({
    ...hello,
    channels: {
      email: "now",
      sms: {
        when: { unless: "email" },
        content: ({ all }) => ({ text: all.map(({ n }) => n).join("+") }),
      },
    },
    group,
  });

  const { notify, advance, outbox, confirm } = createTestPong(
    pong.serve({ a: { chat } }),
    { now: noon, people },
  );

  const bounce = async (email: number) => {
    const { id = "" } = outbox.email[email] ?? {};

    await confirm.email({ id }, { status: "address-gone" });
  };

  await notify.a.chat({ to: bob, n: 1 }, none);
  await advance("0s");
  await notify.a.chat({ to: bob, n: 2 }, none);
  await advance("8m");
  await bounce(0);
  await advance("0s");
  await bounce(1);
  await notify.a.chat({ to: bob, n: 2 }, planned("2026-12-23T12:12:00Z"));
  await advance("1m");
  // Its email leaves at 12:10, and its sms joins the one that waits.
  await notify.a.chat({ to: bob, n: 3 }, none);
  await advance("1d");

  // Five minutes after the last one that left.
  expect(outbox.sms.map(({ content }) => content.text)).toEqual(["1", "2"]);
  expect(toTimes(outbox.sms)).toEqual(["12:08:00", "12:13:00"]);
});

test("the push is refused in the window of the sms: the sms still waits for the end of it", async () => {
  const chat = pong.notification({
    ...hello,
    channels: { push: "now", sms: { unless: "push" } },
    group,
  });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { chat } }),
    {
      now: noon,
      people: { user: [{ ...bob, addresses: { ...bob.addresses, push: [] } }] },
    },
  );

  await notify.a.chat({ to: bob, n: 1 }, none);
  await advance("1m");
  await notify.a.chat({ to: bob, n: 2 }, none);
  await advance("1m");
  await notify.a.chat({ to: bob, n: 3 }, none);
  await advance("1d");

  expect(toTimes(outbox.sms)).toEqual(["12:00:00", "12:05:00"]);
});
