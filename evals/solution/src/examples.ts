import type { ExamplesOf } from "@priemskiyyy/pong";
import type { served } from "src/server";

const room = { id: "design", name: "Design" };

const message = {
  id: "m1",
  roomId: "design",
  author: "Ann",
  text: "The logo is ready",
};

const comment = {
  id: "c1",
  documentId: "d1",
  author: "Ann",
  text: "Is this still true?",
};

export const examples = {
  chat: {
    newMessage: [{ data: { message, room }, loaded: { message, room } }],
  },
  comments: {
    added: [
      { data: { comment, why: "mention" }, loaded: { comment } },
      { data: { comment, why: "follow" }, loaded: { comment } },
    ],
  },
  invitations: { invited: [{ data: { team: "Design" } }] },
  parcels: { atTheDoor: [{ data: { parcel: { id: "p1" } } }] },
  summaries: { morning: [{ data: { day: "2026-03-03" } }] },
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
  guest: [
    {
      id: "eve@mail.example",
      locale: "en",
      zone: "Europe/Berlin",
      addresses: { email: "eve@mail.example" },
    },
  ],
};
