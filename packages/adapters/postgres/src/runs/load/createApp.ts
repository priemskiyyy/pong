import { channel, consent, pages, Pong } from "@priemskiyyy/pong";
import type { Rate } from "@priemskiyyy/pong";
import type { Pool } from "pg";
import { postgres } from "src/postgres";
import { post } from "src/runs/post";
import { z } from "zod";

const toPerson = (id: string) => ({
  id,
  locale: "en",
  zone: "UTC",
  addresses: { email: id },
});

/** An app with one channel, a newsletter and a code. */
export const createApp = ({
  pool,
  url,
  rate,
}: {
  pool: Pool;
  url: string;
  rate: Rate | null;
}) => {
  const store = postgres({ pool });
  const app = pages({ home: { schema: z.object({}) } }, { home: () => "/" });

  const pong = new Pong({
    store,
    channels: {
      email: channel({
        address: z.string(),
        content: ({ title }) => ({ title }),
        idempotent: "1d",
        send: (message) => post(`${url}/email`, message),
        ...(rate === null ? {} : { rate: { total: rate } }),
      }),
    },
    people: { user: async (ids: string[]) => ids.map(toPerson) },
    plugins: [consent({ url: "https://example.com/leave" })],
    mode: "live",
  });

  const issue = pong.notification({
    kind: "news",
    to: "user",
    access: "everyone",
    data: { issue: z.string() },
    channels: { email: "now" },
    content: ({ issue }) => ({
      title: `issue ${issue}`,
      text: "",
      opens: app.home({}),
    }),
  });

  const code = pong.notification({
    kind: "urgent",
    to: "user",
    access: "everyone",
    data: { code: z.string() },
    channels: { email: "now" },
    expires: "10m",
    content: ({ code }) => ({
      title: `code ${code}`,
      text: "",
      opens: app.home({}),
    }),
  });

  return { store, ...pong.serve({ load: { issue, code } }) };
};
