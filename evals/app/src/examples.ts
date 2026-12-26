import type { ExamplesOf } from "@priemskiyyy/pong";
import type { served } from "src/server";

const room = { id: "design", name: "Design" };

const message = {
  id: "m1",
  roomId: "design",
  author: "Ann",
  text: "The logo is ready",
};

export const examples = {
  chat: {
    newMessage: [{ data: { message, room }, loaded: { message, room } }],
  },
} satisfies ExamplesOf<typeof served>;

export const people = {
  user: [
    {
      id: "bob",
      name: "Bob",
      locale: "en",
      zone: "Europe/Berlin",
      addresses: {
        push: "bobs-phone",
        sms: "+491700000",
        email: "bob@acme.example",
        inbox: "bob",
      },
    },
  ],
};
