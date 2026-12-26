import { entity, memory, pages, Pong } from "@priemskiyyy/pong";
import { channels } from "src/channels";
import { db } from "src/db";
import type { UserId } from "src/ids";
import { RoomId } from "src/ids";
import { z } from "zod";

export const app = pages(
  { room: { schema: z.object({ id: RoomId }) } },
  { room: ({ id }) => `/rooms/${id}` },
);

export const room = entity({ id: RoomId, load: db.rooms });

/** The app of a page that is not about how to set one up. */
export const { notification, serve } = new Pong({
  store: memory(),
  channels,
  people: {
    user: async (ids: z.infer<typeof UserId>[]) => {
      const users = await db.users(ids);

      return users.map(({ email, phone, ...user }) => ({
        ...user,
        addresses: { inbox: user.id, email, sms: phone },
      }));
    },
  },
  plugins: [],
  mode: "live",
});
