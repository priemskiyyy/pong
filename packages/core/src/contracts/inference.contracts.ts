import type { ReactElement } from "react";
import { given } from "src/contracts/given.fixture";
import { literal } from "src/contracts/literal.fixture";
import { base } from "src/contracts/base.fixture";
import { db } from "src/sample/db";
import type { EmailContent } from "src/sample/channels/EmailContent";
import type { Email } from "src/sample/ids/Email";
import type { MessageId } from "src/sample/ids/MessageId";
import type { UserId } from "src/sample/ids/UserId";
import { app, message, notification, room } from "src/sample/pong";
import { notify, served } from "src/sample/server";
import { channel, plugin, Pong, quietHours } from "src/index";
import { createTestPong } from "src/testing";
import type { Queued } from "src/types/Queued";
import type { Trouble } from "src/types/Trouble";
import { expectTypeOf } from "vitest";
import { z } from "zod";

declare const body: ReactElement;

const { tx, bob, ann, room: lobby } = given;

/** Nothing the user touches is `any`. */
export const verifyInference = async () => {
  notification({
    kind: "activity",
    to: "user",
    data: { message, room, number: z.number() },
    channels: {
      push: "now",
      email: {
        content: (message) => {
          expectTypeOf(message).not.toBeAny();
          expectTypeOf(message.number).toEqualTypeOf<number>();
          expectTypeOf(message.message.text).toEqualTypeOf<string>();
          expectTypeOf(message.to.id).toEqualTypeOf<UserId>();
          expectTypeOf(message.now).toEqualTypeOf<Date>();

          return { subject: "", body };
        },
      },
    },
    access: (message) => {
      expectTypeOf(message).not.toBeAny();
      expectTypeOf(message.to.locale).toEqualTypeOf<"en" | "uk">();
      expectTypeOf(message.room.name).toEqualTypeOf<string>();
      expectTypeOf(message.now).toEqualTypeOf<Date>();

      return true;
    },
    relevant: ({ number, now }) => {
      expectTypeOf(now).toEqualTypeOf<Date>();

      return number > 1;
    },
    group: {
      by: (message) => {
        expectTypeOf(message.room).toEqualTypeOf<{ id: typeof lobby.id }>();

        return message.room;
      },
      within: "1m",
    },
    content: (message) => {
      expectTypeOf(message.count).toEqualTypeOf<number>();
      expectTypeOf(message.now).toEqualTypeOf<Date>();
      expectTypeOf(message.all[0]?.number).toEqualTypeOf<number | undefined>();

      return { title: "", text: "", opens: app.room(message.room) };
    },
  });

  const world = createTestPong(served, { now: new Date(), people: {} });
  const [email] = world.outbox.email;
  const [alert] = world.outbox.slack;

  expectTypeOf(email?.address).toEqualTypeOf<Email | undefined>();
  expectTypeOf(email?.content).toEqualTypeOf<EmailContent | undefined>();
  expectTypeOf(alert?.content).toEqualTypeOf<{ text: string } | undefined>();
  expectTypeOf(world.next.push).parameter(0).toEqualTypeOf<Trouble>();

  const [explained] = await notify.chat.newMessage.explain({
    to: bob,
    room: lobby,
  });

  const last = explained?.channels.push.at(-1)?.outcome;

  expectTypeOf(last).not.toBeAny();

  if (last?.status === "dropped") {
    expectTypeOf(last.by).not.toBeAny();
    expectTypeOf<"quietHours">().toExtend<typeof last.by>();
    expectTypeOf<"nobody">().not.toExtend<typeof last.by>();
  }

  const words = { message: given.message, room: lobby };

  expectTypeOf(
    await notify.chat.newMessage({ to: bob, ...words }, { tx }),
  ).toEqualTypeOf<Queued>();
  expectTypeOf(
    await notify.chat.newMessage({ to: [bob, ann], ...words }, { tx }),
  ).toEqualTypeOf<Queued[]>();
  expectTypeOf(notify.chat.newMessage)
    .parameter(1)
    .toHaveProperty("tx")
    .toEqualTypeOf<{ memory: true } | "none">();

  const { each } = await served.person({ user: bob }).settings();

  expectTypeOf(each.chat).toEqualTypeOf<{
    newMessage: { push: boolean; inbox: boolean; email: boolean };
  }>();
  expectTypeOf(each).not.toHaveProperty("support");
};

/** Shared pieces and helpers keep their types. */
export const verifyComposition = () => {
  const readable = literal({
    to: "user",
    data: { message, room },
    access: ({
      to,
      message,
    }: {
      to: { id: UserId };
      message: { id: MessageId };
    }) => db.canRead(to, message),
  });

  const everywhere = literal({
    push: "now",
    inbox: "now",
    email: { after: "1h", unless: "seen" },
  });

  notification({
    ...readable,
    kind: "activity",
    channels: everywhere,
    content: ({ message, room }) => ({
      title: room.name,
      text: message.text,
      opens: app.room(room),
    }),
  });

  const defaults = [
    quietHours({ from: "22:00", until: "08:00" }),
    plugin({ name: "mine", after: () => {} }),
  ];

  new Pong({
    ...base,
    channels: {
      ...base.channels,
      extra: channel({
        address: z.string(),
        content: ({ title }) => ({ title }),
        send: async () => ({ status: "submitted" }),
      }),
    },
    people: {
      user: async (ids: UserId[]) =>
        ids.map((id) => ({
          id,
          locale: "",
          zone: "",
          addresses: { extra: "" },
        })),
    },
    plugins: [...defaults],
  });
};
