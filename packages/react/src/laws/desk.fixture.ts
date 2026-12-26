import { channel, link, memory, Pong, preferences } from "@priemskiyyy/pong";
import { z } from "zod";

const user: "user" = "user";
const access: "everyone" = "everyone";
const activity: "activity" = "activity";

const send = async (): Promise<{ status: "submitted" }> => ({
  status: "submitted",
});

const toWords = ({ n }: { n: number }) => ({
  title: `Message ${n}`,
  text: "Look at this",
  opens: link(`https://acme.example/messages/${n}`),
});

export const toPerson = (id: string) => ({
  id,
  locale: "en",
  zone: "UTC",
  addresses: { push: `token of ${id}`, email: `${id}@acme.example`, inbox: id },
});

export const ops = {
  id: "ops",
  locale: "en",
  zone: "UTC",
  addresses: { slack: "C1" },
};

const text = channel({
  address: z.string(),
  content: ({ title }) => ({ title }),
  send,
});

const pong = new Pong({
  store: memory(),
  mode: "live",
  channels: {
    push: text,
    email: text,
    slack: text,
    inbox: channel({
      address: z.string(),
      content: ({ title, text, link }) => ({ title, text, link }),
      send,
      silent: true,
      inbox: true,
    }),
  },
  people: {
    user: async (ids: string[]) => ids.map(toPerson),
    team: async (ids: string[]) => ids.map((id) => ({ ...ops, id })),
  },
  plugins: [preferences()],
});

const newMessage = pong.notification({
  kind: activity,
  to: user,
  access,
  data: { n: z.number() },
  channels: {
    push: "now",
    inbox: "now",
    email: { after: "1h", unless: "seen" },
  },
  content: toWords,
});

const mention = pong.notification({
  kind: activity,
  to: user,
  access,
  data: { n: z.number() },
  channels: { push: "now", email: { default: "off" } },
  content: toWords,
});

const call = pong.notification({
  kind: "urgent",
  to: user,
  access,
  data: { n: z.number() },
  channels: { push: "now" },
  content: toWords,
});

const paymentFailed = pong.notification({
  kind: activity,
  to: "team",
  access,
  data: { n: z.number() },
  channels: { slack: "now" },
  content: toWords,
});

/** A small app on the server. Bob can switch two of these off, and the other two are none of his business. */
export const served = pong.serve({
  chat: { newMessage, mention, call },
  orders: { paymentFailed },
});
