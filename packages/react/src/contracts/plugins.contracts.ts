import { channel, link, memory, Pong } from "@priemskiyyy/pong";
import { createPongReact } from "src/createPongReact";
import { z } from "zod";

const pong = new Pong({
  store: memory(),
  mode: "live",
  plugins: [],
  channels: {
    inbox: channel({
      address: z.string(),
      content: ({ title }) => ({ title }),
      send: async () => ({ status: "submitted" }),
      inbox: true,
    }),
  },
  people: {
    user: async (ids: string[]) =>
      ids.map((id) => ({
        id,
        locale: "en",
        zone: "UTC",
        addresses: { inbox: id },
      })),
  },
});

const newMessage = pong.notification({
  kind: "activity",
  to: "user",
  access: "everyone",
  data: { n: z.number() },
  channels: { inbox: "now" },
  content: () => ({
    title: "Hi",
    text: "",
    opens: link("https://acme.example"),
  }),
});

/** An app without `preferences()`. */
export const served = pong.serve({ chat: { newMessage } });

const { useInbox, useSettings } = createPongReact<typeof served, "user">({
  url: "/pong",
  open: (to: string) => to,
});

export const inbox = () => useInbox();
// @ts-expect-error The server keeps no switches, and the message says what adds them.
export const settings = () => useSettings();
