import { channel, link } from "@priemskiyyy/pong";
import type { Outgoing, Plugin } from "@priemskiyyy/pong";
import { Pong } from "@priemskiyyy/pong/effect";
import { Effect, Schema } from "effect";
import { z } from "zod";

/** An app that tells people something by email, and what its provider was asked for. */
export const createApp = ({
  plugins = [],
}: { plugins?: Plugin<"mine", never>[] } = {}) => {
  const received: Outgoing<string, { title: string }>[] = [];

  const pong = new Pong({
    channels: {
      email: channel({
        address: z.string(),
        content: ({ title }) => ({ title }),
        send: async (message) => {
          received.push(message);

          return { status: "submitted" };
        },
      }),
    },
    people: {
      user: (ids: string[]) =>
        Effect.succeed(
          ids.map((id) => ({
            id,
            locale: "en",
            zone: "UTC",
            addresses: { email: id },
          })),
        ),
    },
    plugins,
    mode: "live",
  });

  const note = pong.notification({
    kind: "activity",
    to: "user",
    access: "everyone",
    data: { text: Schema.String },
    channels: { email: "now" },
    content: ({ text }) => ({
      title: text,
      text: "",
      opens: link("https://acme.example"),
    }),
  });

  class Notify extends pong.Service<Notify>()("Notify", { app: { note } }) {}

  return {
    Notify,
    received,
    send: (text: string) =>
      Notify.use((notify) => notify.app.note({ to: { id: "bob" }, text })),
  };
};
