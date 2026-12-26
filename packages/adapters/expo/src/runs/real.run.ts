import { link, memory, plugin, Pong } from "@priemskiyyy/pong";
import type { DeadAddress } from "@priemskiyyy/pong";
import { Expo } from "expo-server-sdk";
import { expo } from "src/expo";
import { expect, test } from "vitest";

// Against the real Expo, with a token that no phone has. So no push ever arrives.

const nobody = { token: "ExponentPushToken[pongpongpongpongpongpo]" };
const bob = { id: "bob" };
const text = "Nobody sees this";

const basic = () => ({
  title: "A test of Pong",
  text,
  opens: link("https://acme.example"),
});

/** All that a push can say. */
const content = () => ({
  title: "A test of Pong",
  body: text,
  url: "https://acme.example",
  badge: 3,
});

const startApp = (client: () => Expo) => {
  const channels = { push: expo({ client }) };
  const dead: string[] = [];
  const errors: string[] = [];

  const pong = new Pong({
    store: memory(),
    channels,
    people: {
      user: async (ids: string[]) =>
        ids.map((id) => ({
          id,
          locale: "en",
          zone: "UTC",
          addresses: { push: nobody },
          gone: async ({ address }: DeadAddress<typeof channels>) => {
            dead.push(address.token);
          },
        })),
    },
    plugins: [
      plugin({
        name: "listening",
        after: (event) => {
          if (event.type === "threw") {
            errors.push(`${event.error}`);
          }
        },
      }),
    ],
    mode: "live",
  });

  const rang = pong.notification({
    kind: "urgent",
    to: "user",
    data: {},
    access: "everyone",
    channels: { push: { content } },
    content: basic,
  });

  const wrote = pong.notification({
    kind: "activity",
    to: "user",
    data: {},
    access: "everyone",
    channels: { push: { content } },
    content: basic,
  });

  const { notify, worker } = pong.serve({ chat: { rang, wrote } });

  const { chat } = notify;

  return {
    dead,
    errors,
    send: async () => {
      await chat.rang({ to: bob }, { tx: "none" });
      await chat.wrote({ to: bob }, { tx: "none" });
      await worker.run();

      const found = [
        ...(await chat.rang.explain({ to: bob })),
        ...(await chat.wrote.explain({ to: bob })),
      ];

      return found.map(({ channels: { push } }) => push.at(-1)?.outcome);
    },
  };
};

// Expo looks at the type of every field before it looks at the token.
test("Expo takes the request, knows that the token is dead, and the app hears it", async () => {
  const { send, dead, errors } = startApp(() => new Expo());
  const failed = { status: "failed", reason: "address-gone" };

  expect(await send()).toEqual([failed, failed]);
  expect(new Set(dead)).toEqual(new Set([nobody.token]));
  expect(errors).toEqual([]);
});

test("the access token is wrong: the pushes wait, and somebody hears why", async () => {
  const { send, dead, errors } = startApp(
    () => new Expo({ accessToken: "this is no token" }),
  );

  expect(await send()).toMatchObject([
    { status: "pending" },
    { status: "pending" },
  ]);

  expect(dead).toEqual([]);

  expect(new Set(errors)).toEqual(
    new Set(["Error: Expo: AUTHENTICATION_ERROR, status 401"]),
  );
});
