import * as api from "@opentelemetry/api";
import { channel, link, memory, Pong } from "@priemskiyyy/pong";
import type { Answer } from "@priemskiyyy/pong";
import { opentelemetry } from "src/opentelemetry";
import { z } from "zod";

const toUser = (id: string) => ({
  id,
  locale: "en",
  zone: "UTC",
  addresses: { post: `the address of ${id}`, letter: `the address of ${id}` },
});

const kind: "activity" = "activity";
const to: "user" = "user";
const access: "everyone" = "everyone";

const hello = {
  kind,
  to,
  access,
  data: { order: z.string() },
  content: ({ order }: { order: string }) => ({
    title: `The secret of ${order}`,
    text: "",
    opens: link("https://acme.example"),
  }),
};

/** An app with a worker, and channels that open a span of their own, like an instrumented `fetch` would. */
export const startApp = (
  answer: (count: number) => Answer | Error = () => ({ status: "submitted" }),
) => {
  const state = { count: 0 };

  const ask = async () => {
    api.trace.getTracer("fetch").startSpan("POST").end();
    state.count += 1;

    const said = answer(state.count);

    if (said instanceof Error) {
      throw said;
    }

    return said;
  };

  const pong = new Pong({
    store: memory(),
    channels: {
      post: channel({
        address: z.string(),
        content: ({ title }) => ({ title }),
        send: ask,
      }),
      letter: channel({
        address: z.string(),
        content: ({ title }) => ({ title }),
        idempotent: "1d",
        send: ask,
        batch: {
          max: 10,
          send: async ({ messages }) => {
            const said = await ask();

            return messages.map(() => said);
          },
        },
      }),
    },
    people: { user: async (ids: string[]) => ids.map(toUser) },
    plugins: [opentelemetry({ api })],
    mode: "live",
  });

  const { notify, worker } = pong.serve({
    shop: {
      paid: pong.notification({ ...hello, channels: { post: "now" } }),
      sold: pong.notification({
        ...hello,
        group: { by: () => "all", within: "1s" },
        channels: { post: "now" },
      }),
      letter: pong.notification({ ...hello, channels: { letter: "now" } }),
    },
  });

  return { notify, worker };
};
