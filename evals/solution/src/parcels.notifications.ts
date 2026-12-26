import { app, notification } from "src/pong";
import { z } from "zod";

export const atTheDoor = notification({
  kind: "urgent",
  to: "user",
  data: { parcel: z.object({ id: z.string() }) },
  access: "everyone",
  channels: {
    push: "now",
    sms: { unless: "push" },
    email: { unless: "sms" },
  },
  expires: "5m",
  content: () => ({
    title: "Your parcel is here",
    text: "The courier is at the door",
    opens: app.home({}),
  }),
});
