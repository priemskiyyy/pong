import { channel, link, memory, plugin, Pong, preferences } from "src/index";
import type { ChannelName } from "src/oracles/types/ChannelName";
import { BOB } from "src/races/BOB";
import type { Answer } from "src/types/Answer";
import type { Outgoing } from "src/types/Outgoing";
import { z } from "zod";

type Letter = Outgoing<string, { title: string }>;

type Providers = {
  send: {
    [Name in ChannelName]: (letter: Letter) => Promise<Answer<"webhook">>;
  };
  sendBatch: (batch: {
    key: string;
    messages: Letter[];
  }) => Promise<(Answer<"webhook"> | Error)[]>;
};

const opens = link("https://app.example.com");
const address = z.string();

/** A chat that is collected, letters that leave together, and a code with a second channel for when the first one fails. */
export const createServed = (
  { send, sendBatch }: Providers,
  isRelevant: (id: string) => boolean,
) => {
  const pong = new Pong({
    store: memory(),
    channels: {
      push: channel({
        address,
        content: ({ title }) => ({ title }),
        send: (message) => send.push(message),
        confirms: "webhook",
      }),
      email: channel({
        address,
        content: ({ title }) => ({ title }),
        send: (message) => send.email(message),
        batch: { max: 3, send: (batch) => sendBatch(batch) },
        idempotent: "24h",
        confirms: "webhook",
      }),
      sms: channel({
        address,
        content: ({ title }) => ({ title }),
        send: (message) => send.sms(message),
        confirms: "webhook",
      }),
    },
    people: { user: async (ids: string[]) => ids.map(() => BOB) },
    plugins: [
      preferences(),
      // Troubles are on purpose here. Without somebody who listens, all of them would go to the console.
      plugin({ name: "listening", after: () => {} }),
    ],
    mode: "live",
  });

  return pong.serve({
    app: {
      chat: pong.notification({
        kind: "activity",
        to: "user",
        data: { id: z.string(), room: z.string() },
        access: "everyone",
        relevant: ({ id }) => isRelevant(id),
        group: { by: ({ room }) => room, within: "5m" },
        channels: {
          push: "now",
          email: { after: "10m", unless: "seen" },
          sms: { when: { unless: "push" } },
        },
        content: ({ all }) => ({
          title: all.map(({ id }) => id).join(" "),
          text: "",
          opens,
        }),
      }),
      letter: pong.notification({
        kind: "activity",
        to: "user",
        data: { id: z.string() },
        access: "everyone",
        relevant: ({ id }) => isRelevant(id),
        channels: { email: "now", sms: { when: { unless: "email" } } },
        content: ({ id }) => ({ title: id, text: "", opens }),
      }),
      code: pong.notification({
        kind: "urgent",
        to: "user",
        data: { id: z.string() },
        access: "everyone",
        channels: { email: "now", sms: { when: { unless: "email" } } },
        content: ({ id }) => ({ title: id, text: "", opens }),
      }),
    },
  });
};
