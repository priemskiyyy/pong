import { link, memory, Pong, secret, secrets } from "@priemskiyyy/pong";
import { WebClient } from "@slack/web-api";
import { slack } from "src/index";
import type { SlackContent } from "src/index";
import { expectTypeOf } from "vitest";
import { z } from "zod";

const vault = {
  seal: async (plain: string) => plain,
  open: async (sealed: string) => sealed,
};

const channels = {
  slack: slack({ client: (settings) => new WebClient("xoxb", settings) }),
};

const person = { locale: "en", zone: "UTC" };

const pong = new Pong({
  store: memory(),
  channels,
  people: {
    team: async (ids: string[]) =>
      ids.map((id) => ({ ...person, id, addresses: { slack: "C0ORDERS" } })),
  },
  plugins: [secrets(vault)],
  mode: "live",
});

const opens = link("https://a.example");
const own = (content: SlackContent) => content;

/** What a message may be. */
export const verifyMessage = () => {
  pong.notification({
    kind: "activity",
    to: "team",
    access: "everyone",
    data: { order: z.string() },
    channels: {
      slack: {
        content: ({ order }) => ({
          text: order,
          blocks: [
            { type: "header", text: { type: "plain_text", text: order } },
          ],
        }),
      },
    },
    content: () => ({ title: "", text: "", opens }),
  });

  pong.notification({
    kind: "activity",
    to: "team",
    access: "everyone",
    data: {},
    channels: {
      slack: {
        // @ts-expect-error blocks alone: the notification on the phone says nothing
        content: () => own({ blocks: [{ type: "divider" }] }),
      },
    },
    content: () => ({ title: "", text: "", opens }),
  });

  pong.notification({
    kind: "urgent",
    to: "team",
    access: "everyone",
    data: { code: secret(z.string()) },
    channels: {
      slack: {
        // @ts-expect-error a code in a channel that the whole team can read, and search
        content: ({ code }) => ({ text: code }),
      },
    },
    expires: "10m",
    content: () => ({ title: "", text: "", opens }),
  });
};

/** What `slack()` needs, and what an address is. */
export const verifyOptions = () => {
  slack({
    client: (settings) => {
      expectTypeOf(settings.retryConfig).toEqualTypeOf<{ retries: 0 }>();

      return new WebClient("xoxb", settings);
    },
    rate: "20/min",
  });

  // @ts-expect-error a client that is there before anybody posts something
  slack({ client: new WebClient("xoxb") });

  new Pong({
    store: memory(),
    channels,
    people: {
      // @ts-expect-error a channel in an object: Slack wants its id
      team: async (ids: string[]) =>
        ids.map((id) => ({
          ...person,
          id,
          addresses: { slack: { channel: "C0ORDERS" } },
        })),
    },
    plugins: [],
    mode: "live",
  });
};
