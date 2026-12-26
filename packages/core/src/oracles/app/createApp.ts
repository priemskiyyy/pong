import {
  channel,
  consent,
  memory,
  plugin,
  Pong,
  preferences,
  quietHours,
  secrets,
} from "src/index";
import type { createPeople } from "src/oracles/app/createPeople";
import type { createProvider } from "src/oracles/app/createProvider";
import { quietByHand } from "src/oracles/app/quietByHand";
import type { ChannelName } from "src/oracles/types/ChannelName";
import type { PersonName } from "src/oracles/types/PersonName";
import type { Variant } from "src/oracles/types/Variant";
import { z } from "zod";

type Send = ReturnType<typeof createProvider>["send"];

const address = z.string();

/** The setup of the app: three channels that behave as differently as real ones do. */
export const createApp = ({
  people,
  send,
  variant,
}: {
  people: ReturnType<typeof createPeople>;
  send: { [Name in ChannelName]: Send };
  variant: Variant;
}) => {
  const plugins = [
    preferences(),
    consent({ url: "https://app.example.com/leave" }),
    variant === "by hand"
      ? quietByHand()
      : quietHours({ from: "22:00", until: "08:00" }),
    secrets({
      seal: async (plain) => btoa(plain),
      open: async (sealed) => atob(sealed),
    }),
    // Troubles are on purpose here. Without somebody who listens, all of them would go to the console.
    plugin({ name: "listening", after: () => {} }),
  ];

  return new Pong({
    store: memory(),
    channels: {
      push: channel({
        address,
        content: ({ title, text }) => ({ title, text }),
        send: (message) => send.push(message),
        confirms: "webhook",
      }),
      email: channel({
        address,
        content: ({ title, text }) => ({ title, text }),
        send: (message) => send.email(message),
        silent: true,
        secrets: "allowed",
        idempotent: "24h",
        rate: { total: "10/min" },
        confirms: "webhook",
      }),
      sms: channel({
        address,
        content: ({ title, text }) => ({ title, text }),
        send: (message) => send.sms(message),
        secrets: "allowed",
        confirms: "webhook",
      }),
    },
    people: { user: async (ids: PersonName[]) => ids.map((id) => people[id]) },
    plugins: variant === "reversed" ? [...plugins].reverse() : plugins,
    mode: "live",
  });
};
