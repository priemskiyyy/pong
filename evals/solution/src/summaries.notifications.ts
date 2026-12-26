import { db } from "src/db";
import { app, notification } from "src/pong";
import { z } from "zod";

export const morning = notification({
  kind: "activity",
  to: "user",
  data: { day: z.string() },
  access: "everyone",
  relevant: async ({ to }) => (await db.openTasks(to.id)) > 0,
  channels: { email: "now" },
  content: () => ({
    title: "Your day",
    text: "You have open tasks",
    opens: app.home({}),
  }),
});
