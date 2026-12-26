import { given } from "src/contracts/given.fixture";
import { note } from "src/contracts/note.fixture";
import { message, notification, pong, room } from "src/sample/pong";
import { notify } from "src/sample/server";
import * as v from "valibot";
import { expectTypeOf } from "vitest";
import { z } from "zod";

declare const maybe: { bob?: typeof given.bob };

const { tx, bob, room: lobby } = given;

const mentioned = notification({
  ...note,
  data: {
    message,
    note: z.string().optional(),
    tone: z.string().default("calm"),
    size: v.optional(v.string(), "s"),
  },
  channels: { push: "now" },
});

const welcome = notification({
  ...note,
  data: {},
  channels: { email: "now" },
});

export const verifyHandle = () => {
  const { chat } = pong.serve({ chat: { mentioned, welcome } }).notify;

  // A new field with a default breaks nobody who already sends.
  chat.mentioned({ to: bob, message: given.message }, { tx });
  chat.mentioned({ to: bob, message: given.message, note: "Hi" }, { tx });
  // @ts-expect-error optional, but still text
  chat.mentioned({ to: bob, message: given.message, note: 1 }, { tx });
  // @ts-expect-error the message is not optional
  chat.mentioned({ to: bob, note: "Hi" }, { tx });

  // Without data, the person says enough.
  chat.welcome({ to: bob }, { tx });
  chat.welcome.seen({ to: bob });
  chat.welcome.cancel({ to: bob });
  chat.welcome.explain({ to: bob });
  // @ts-expect-error whose welcome?
  chat.welcome.explain({});
  // Only a look, so the person is enough.
  notify.chat.newMessage.explain({ to: bob });
  // @ts-expect-error whose message?
  notify.chat.newMessage.explain({ room: lobby });
  // @ts-expect-error perhaps nobody
  notify.chat.newMessage.explain({ to: maybe.bob });

  notify.chat.newMessage.cancel({ room: lobby });
  // @ts-expect-error perhaps nobody: without `to`, it would be cancelled for everybody
  notify.chat.newMessage.cancel({ to: maybe.bob, room: lobby });

  expectTypeOf(notify.chat.newMessage.seen).parameter(0).not.toBeAny();
  expectTypeOf(room).not.toBeAny();
};
