import { link, memory, Pong, secret, secrets } from "@priemskiyyy/pong";
import type { DeadAddress } from "@priemskiyyy/pong";
import { Expo } from "expo-server-sdk";
import { expo } from "src/index";
import type { PushContent } from "src/index";
import { expectTypeOf } from "vitest";
import { z } from "zod";

const vault = {
  seal: async (plain: string) => plain,
  open: async (sealed: string) => sealed,
};

const client = () => new Expo();
const channels = { push: expo({ client }) };
const phone = { token: "ExponentPushToken[abc]" };
const person = { locale: "en", zone: "UTC" };

const base = { store: memory(), channels, mode: "live" } satisfies object;

const pong = new Pong({
  store: memory(),
  channels,
  people: {
    user: async (ids: string[]) =>
      ids.map((id) => ({
        ...person,
        id,
        addresses: { push: [phone, phone] },
        gone: async ({ address }: DeadAddress<typeof channels>) => {
          expectTypeOf(address).toEqualTypeOf<{ token: string }>();
        },
      })),
  },
  plugins: [secrets(vault)],
  mode: "live",
});

const opens = link("https://a.example");
const own = (push: PushContent) => push;

/** What a push may be. */
export const verifyPush = () => {
  pong.notification({
    kind: "activity",
    to: "user",
    access: "everyone",
    data: { room: z.string() },
    channels: {
      push: {
        content: ({ room }) => ({ title: room, body: "", badge: 1 }),
      },
    },
    content: () => ({ title: "", text: "", opens }),
  });

  pong.notification({
    kind: "activity",
    to: "user",
    access: "everyone",
    data: {},
    channels: {
      push: {
        // @ts-expect-error a push that says nothing
        content: () => own({ title: "" }),
      },
    },
    content: () => ({ title: "", text: "", opens }),
  });

  pong.notification({
    kind: "urgent",
    to: "user",
    access: "everyone",
    data: { code: secret(z.string()) },
    channels: {
      push: {
        // @ts-expect-error a code on a locked screen, where everybody can read it
        content: ({ code }) => ({ title: "", body: code }),
      },
    },
    expires: "10m",
    content: () => ({ title: "", text: "", opens }),
  });
};

/** What `expo()` needs, and what an address is. */
export const verifyOptions = () => {
  expo({ client, rate: "6/s" });

  // @ts-expect-error a client that is there before anybody sends something
  expo({ client: client() });

  new Pong({
    ...base,
    people: {
      // @ts-expect-error a token alone: tomorrow a phone needs a second field, and every address in the database is wrong
      user: async (ids: string[]) =>
        ids.map((id) => ({
          ...person,
          id,
          addresses: { push: "ExponentPushToken[abc]" },
        })),
    },
    plugins: [],
  });
};
