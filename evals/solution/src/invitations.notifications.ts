import { app, notification } from "src/pong";
import { z } from "zod";

export const invited = notification({
  kind: "activity",
  to: "guest",
  data: { team: z.string() },
  again: { after: "1m" },
  access: "everyone",
  channels: { email: "now" },
  content: ({ team }) => ({
    title: `You are invited to ${team}`,
    text: "Say yes or no",
    opens: app.home({}),
  }),
});
