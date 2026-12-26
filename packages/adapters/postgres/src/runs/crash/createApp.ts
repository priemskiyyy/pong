import { channel, pages, Pong } from "@priemskiyyy/pong";
import type { Pool } from "pg";
import { postgres } from "src/postgres";
import { createRing } from "src/runs/crash/createRing";
import { postTogether } from "src/runs/crash/postTogether";
import { post } from "src/runs/post";
import { z } from "zod";

const toPerson = (id: string) => ({
  id,
  locale: "en",
  zone: "UTC",
  addresses: {
    push: id,
    email: id,
    sms: id,
    mail: id,
    ring: ["ring1", "ring2"],
  },
});

/** What every server of the crash run has. The title of a message is the ids of the things it is about. */
export const createApp = ({
  pool,
  url,
  gone = async () => {},
}: {
  pool: Pool;
  url: string;
  /** Hears of every phone that is dead. */
  gone?: (dead: { address: unknown }) => Promise<void>;
}) => {
  const store = postgres({ pool });
  const { send, check } = createRing(url);
  const app = pages({ home: { schema: z.object({}) } }, { home: () => "/" });

  const pong = new Pong({
    store,
    channels: {
      // Its provider forgets the key, so a doubt stays a doubt.
      push: channel({
        address: z.string(),
        content: ({ title }) => ({ title }),
        send: (message) => post(`${url}/push`, message),
      }),
      email: channel({
        address: z.string(),
        content: ({ title }) => ({ title }),
        idempotent: "1d",
        send: (message) => post(`${url}/email`, message),
      }),
      sms: channel({
        address: z.string(),
        content: ({ title }) => ({ title }),
        idempotent: "1d",
        send: (message) => post(`${url}/sms`, message),
      }),
      mail: channel({
        address: z.string(),
        content: ({ title }) => ({ title }),
        idempotent: "1d",
        send: (message) => post(`${url}/mail`, message),
        batch: {
          max: 6,
          send: (batch) => postTogether(`${url}/mails`, batch),
        },
      }),
      ring: channel({
        address: z.string(),
        content: ({ title }) => ({ title }),
        idempotent: "1d",
        send: (message) => send(message),
        confirms: { after: "0.3s", check },
      }),
    },
    people: {
      user: async (ids: string[]) =>
        ids.map((id) => ({ ...toPerson(id), gone })),
    },
    plugins: [],
    mode: "live",
  });

  const data = { thing: z.string(), room: z.string() };

  const message = pong.notification({
    kind: "activity",
    to: "user",
    access: "everyone",
    data,
    group: { by: ({ room }) => room, within: "1s" },
    channels: { push: "now", email: "now" },
    content: ({ all }) => ({
      title: all.map(({ thing }) => thing).join(" "),
      text: "",
      opens: app.home({}),
    }),
  });

  const code = pong.notification({
    kind: "urgent",
    to: "user",
    access: "everyone",
    data,
    channels: { push: "now", sms: { unless: "push" } },
    expires: "1h",
    content: ({ thing }) => ({
      title: thing,
      text: "",
      opens: app.home({}),
    }),
  });

  const letter = pong.notification({
    kind: "activity",
    to: "user",
    access: "everyone",
    data,
    channels: { mail: "now" },
    content: ({ thing }) => ({
      title: thing,
      text: "",
      opens: app.home({}),
    }),
  });

  const ring = pong.notification({
    kind: "activity",
    to: "user",
    access: "everyone",
    data,
    channels: { ring: "now" },
    content: ({ thing }) => ({
      title: thing,
      text: "",
      opens: app.home({}),
    }),
  });

  return { store, ...pong.serve({ crash: { message, code, letter, ring } }) };
};
