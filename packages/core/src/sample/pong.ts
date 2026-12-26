import { development } from "src/development";
import {
  analytics,
  consent,
  entity,
  limits,
  memory,
  pages,
  Pong,
  preferences,
  quietHours,
  secrets,
} from "src/index";
import { channels } from "src/sample/channels";
import { db } from "src/sample/db";
import { MessageId } from "src/sample/ids/MessageId";
import { OrderId } from "src/sample/ids/OrderId";
import { RoomId } from "src/sample/ids/RoomId";
import { UserId } from "src/sample/ids/UserId";
import { people } from "src/sample/people";
import { trace } from "src/sample/trace";
import { vault } from "src/sample/vault";
import { z } from "zod";

export const app = pages(
  {
    room: { schema: z.object({ id: RoomId }) },
    order: { schema: z.object({ id: OrderId }) },
    signIn: { schema: z.object({}) },
  },
  {
    room: ({ id }) => `/rooms/${id}`,
    order: ({ id }) => `/orders/${id}`,
    signIn: () => "/sign-in",
  },
);

export const message = entity({ id: MessageId, load: db.messages });
export const room = entity({ id: RoomId, load: db.rooms });
export const order = entity({ id: OrderId, load: db.orders });
export const user = entity({ id: UserId, load: db.users });

export const pong = new Pong({
  store: memory(),
  channels,
  people,
  mode: development(),
  plugins: [
    quietHours({ from: "22:00", until: "08:00" }),
    limits({ max: 30, within: "1h" }),
    preferences(),
    consent({ url: "https://app.example/unsubscribe" }),
    secrets(vault),
    analytics({
      track: ({ type, notification }) =>
        trace.track(`notification ${type}`, { name: notification.name }),
    }),
  ],
});
export const { notification } = pong;
