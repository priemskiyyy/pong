import type { ExamplesOf } from "@priemskiyyy/pong";
import { Email, RoomId, UserId } from "src/ids";
import type { served } from "src/server";

const room = { id: RoomId.parse("design"), name: "Design" };

export const examples = {
  rooms: { invited: [{ data: { room }, loaded: { room } }] },
} satisfies ExamplesOf<typeof served>;

const id = UserId.parse("bob");

export const people = {
  user: [
    {
      id,
      name: "Bob",
      locale: "en",
      zone: "Europe/Berlin",
      addresses: {
        inbox: id,
        email: Email.parse("bob@acme.example"),
        sms: null,
      },
    },
  ],
};
