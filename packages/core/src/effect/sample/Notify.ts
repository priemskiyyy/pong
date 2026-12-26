import { Effect, Schema } from "effect";
import { Access, Messages, Rooms, Users } from "src/effect/sample/Services";
import { entity } from "src/effect/utils/entity";
import { Pong } from "src/effect/utils/Pong";
import { secret } from "src/effect/utils/secret";
import { limits, quietHours, secrets } from "src/index";
import { channels } from "src/sample/channels";
import type { MessageId } from "src/sample/ids/MessageId";
import type { RoomId } from "src/sample/ids/RoomId";
import type { UserId } from "src/sample/ids/UserId";
import { app } from "src/sample/pong";
import { vault } from "src/sample/vault";

const isMessageId = (value: unknown): value is MessageId =>
  typeof value === "string";

const isRoomId = (value: unknown): value is RoomId => typeof value === "string";

const message = entity({
  id: Schema.declare(isMessageId),
  load: (ids) => Messages.use((messages) => messages.find(ids)),
});

const room = entity({
  id: Schema.declare(isRoomId),
  load: (ids) => Rooms.use((rooms) => rooms.find(ids)),
});

const pong = new Pong({
  channels,
  people: {
    user: Effect.fn("people.user")(function* (ids: UserId[]) {
      const users = yield* Users;
      const found = yield* users.find(ids);

      return found.map(({ tokens, email, phone, ...user }) => ({
        ...user,
        addresses: { push: tokens, email, sms: phone, inbox: user.id },
      }));
    }),
  },
  plugins: [
    quietHours({ from: "22:00", until: "08:00" }),
    limits({ max: 30, within: "1h" }),
    secrets(vault),
  ],
  mode: "live",
});

const newMessage = pong.notification({
  kind: "activity",
  to: "user",
  data: { message, room },
  access: ({ to, message }) =>
    Access.use((access) => access.canRead(to, message)),
  channels: {
    push: "now",
    inbox: "now",
    email: { after: "1h", unless: "seen" },
  },
  content: ({ message, room }) => ({
    title: `${message.from.name} in ${room.name}`,
    text: message.text,
    opens: app.room(room),
  }),
});

const signInCode = pong.notification({
  kind: "urgent",
  to: "user",
  data: {
    attempt: Schema.Struct({ id: Schema.String }),
    code: secret(Schema.String),
  },
  access: "everyone",
  channels: { sms: { content: ({ code }) => ({ text: code }) } },
  content: () => ({
    title: "Your code",
    text: "Open the app",
    opens: app.signIn({}),
  }),
});

export class Notify extends pong.Service<Notify>()("Notify", {
  chat: { newMessage },
  account: { signInCode },
}) {}
