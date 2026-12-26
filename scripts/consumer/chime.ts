import { decodeEnvelope, notification } from "@priemskiyyy/chime/protocol";
import { memory, pages, Pong } from "@priemskiyyy/pong";
import { chime } from "@priemskiyyy/pong-chime";
import { z } from "zod";

// The same for somebody whose app has a Chime. What Expo would get is read as the app reads it.

const schema = {
  room: notification({ schema: z.object({ id: z.string() }) }),
};

const app = pages(schema, { room: ({ id }) => `/rooms/${id}` });
const opened: unknown[] = [];

const read = (data: { [name: string]: unknown } | undefined) => {
  const decoded = decodeEnvelope(schema, `${data?.chime}`);

  opened.push(
    decoded.status === "valid"
      ? { type: decoded.notification.type, data: decoded.notification.data }
      : decoded.status,
  );
};

const pong = new Pong({
  store: memory(),
  channels: {
    push: chime({
      client: () => ({
        sendPushNotificationsAsync: async (messages) =>
          messages.map(({ data }, index) => {
            read(data);

            return { status: "ok", id: `${index}` };
          }),
        getPushNotificationReceiptsAsync: async () => ({}),
      }),
    }),
  },
  people: {
    user: async (ids: string[]) =>
      ids.map((id) => ({
        id,
        locale: "en",
        zone: "Europe/Berlin",
        addresses: { push: { token: `ExponentPushToken[${id}]` } },
        gone: async () => {},
      })),
  },
  plugins: [],
  mode: "live",
});

const written = pong.notification({
  kind: "activity",
  to: "user",
  data: {},
  access: "everyone",
  channels: { push: "now" },
  content: () => {
    const room = { id: "r1", name: "Secret plans" };

    return { title: room.name, text: "", opens: app.room(room) };
  },
});

const { notify, worker } = pong.serve({ chat: { written } });

await notify.chat.written({ to: { id: "bob" } }, { tx: "none" });
await worker.run();

console.log(JSON.stringify(opened));
