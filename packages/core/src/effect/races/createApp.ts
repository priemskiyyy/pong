import { Effect, Schema } from "effect";
import type { Post } from "src/effect/races/Post";
import { Pong } from "src/effect/utils/Pong";
import { channel, link, plugin } from "src/index";
import { z } from "zod";

/** The smallest app with a provider, a screen, and an answer of every kind. */
export const createApp = (post: Post) => {
  const pong = new Pong({
    channels: {
      post: channel({
        address: z.string(),
        content: ({ title }) => ({ title }),
        send: (message) => post.send(message),
      }),
      inbox: channel({
        address: z.string(),
        content: ({ title }) => ({ title }),
        send: async () => ({ status: "submitted" }),
        silent: true,
        inbox: true,
      }),
    },
    people: {
      user: (ids: string[]) =>
        Effect.yieldNow.pipe(
          Effect.as(
            ids.map((id) => ({
              id,
              locale: "en",
              zone: "UTC",
              addresses: { post: id, inbox: id },
            })),
          ),
        ),
    },
    // Troubles are on purpose here, and without somebody who listens they go to the console.
    plugins: [plugin({ name: "listening", after: () => {} })],
    mode: "live",
  });

  const note = pong.notification({
    kind: "activity",
    to: "user",
    data: { id: Schema.String },
    access: () => Effect.as(Effect.yieldNow, true),
    channels: { post: "now", inbox: "now" },
    content: ({ id }) => ({
      title: id,
      text: "",
      opens: link("https://acme.example"),
    }),
  });

  return class Notify extends pong.Service<Notify>()("races/Notify", {
    app: { note },
  }) {};
};
