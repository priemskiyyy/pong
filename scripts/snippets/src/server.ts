import { app, notification, room, serve } from "src/pong";

const invited = notification({
  kind: "activity",
  to: "user",
  data: { room },
  access: "everyone",
  channels: { email: "now" },
  content: ({ room }) => ({
    title: `You are invited to ${room.name}`,
    text: "Say yes or no",
    opens: app.room(room),
  }),
});

export const served = serve({ rooms: { invited } });
