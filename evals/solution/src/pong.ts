import {
  entity,
  memory,
  pages,
  Pong,
  preferences,
  quietHours,
} from "@priemskiyyy/pong";
import { development } from "@priemskiyyy/pong/development";
import { channels } from "src/channels";
import { db } from "src/db";
import { z } from "zod";

export const app = pages(
  {
    home: { schema: z.object({}) },
    room: { schema: z.object({ id: z.string() }) },
    document: { schema: z.object({ id: z.string() }) },
  },
  {
    home: () => "https://acme.example/",
    room: ({ id }) => `https://acme.example/rooms/${id}`,
    document: ({ id }) => `https://acme.example/documents/${id}`,
  },
);

export const room = entity({ id: z.string(), load: db.rooms });
export const message = entity({ id: z.string(), load: db.messages });
export const comment = entity({ id: z.string(), load: db.comments });

export const { notification, serve } = new Pong({
  store: memory(),
  channels,
  people: {
    user: async (ids: string[]) => {
      const users = await db.users(ids);

      return users.map(({ email, phone, pushToken, ...user }) => ({
        ...user,
        addresses: { push: pushToken, sms: phone, email, inbox: user.id },
      }));
    },
    // Somebody without an account. The id is the address.
    guest: async (ids: string[]) =>
      ids.map((id) => ({
        id,
        locale: "en",
        zone: "Europe/Berlin",
        addresses: { email: id },
      })),
  },
  plugins: [quietHours({ from: "22:00", until: "08:00" }), preferences()],
  mode: process.env.NODE_ENV === "production" ? "live" : development(),
});
