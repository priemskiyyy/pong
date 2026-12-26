import { db } from "src/sample/db";
import { app, message, notification, room, user } from "src/sample/pong";
import { WORDS } from "src/sample/WORDS";
import { z } from "zod";

export const newMessage = notification({
  kind: "activity",
  to: "user",
  data: { message, room },
  access: ({ to, message }) => db.canRead(to, message),
  channels: {
    push: "now",
    inbox: "now",
    email: { after: "1h", unless: "seen" },
  },
  group: { by: ({ room }) => room, within: "2m" },
  content: ({ to, message, room, count }) => ({
    title: `${message.from.name} in ${room.name}`,
    text: count === 1 ? message.text : WORDS[to.locale].newMessages(count),
    opens: app.room(room),
  }),
});

export const incomingCall = notification({
  kind: "urgent",
  to: "user",
  data: { call: z.object({ id: z.string() }), room, from: user },
  access: "everyone",
  channels: { push: "now" },
  expires: "30s",
  content: ({ from, room }) => ({
    title: from.name,
    text: "is calling",
    opens: app.room(room),
  }),
});
