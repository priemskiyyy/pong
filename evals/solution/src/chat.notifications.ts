import { db } from "src/db";
import { app, message, notification, room } from "src/pong";

export const newMessage = notification({
  kind: "activity",
  to: "user",
  data: { message, room },
  access: "everyone",
  relevant: async ({ to, room }) => !(await db.isMuted(to.id, room.id)),
  channels: {
    push: "now",
    inbox: "now",
    email: { after: "1h", unless: "seen" },
  },
  content: ({ message, room }) => ({
    title: `${message.author} in ${room.name}`,
    text: message.text,
    opens: app.room(room),
  }),
});
