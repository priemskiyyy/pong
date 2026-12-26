import { link, memory, plugin, Pong } from "@priemskiyyy/pong";
import { expo } from "src/expo";
import "src/testing/startExpo.fixture";
import type { ExpoClient } from "src/types/internal/ExpoClient";
import { expect, test } from "vitest";

// Only now, because the SDK reads where Expo is when it is loaded, and the fixture sets that.
const { Expo } = await import("expo-server-sdk");

const ann = { id: "ann" };

/** Sends one push, and says what became of it, and what somebody heard about it. */
const push = async (client: () => ExpoClient) => {
  const thrown: string[] = [];

  const pong = new Pong({
    store: memory(),
    channels: { push: expo({ client }) },
    people: {
      user: async (ids: string[]) =>
        ids.map((id) => ({
          id,
          locale: "en",
          zone: "UTC",
          addresses: { push: { token: `ExponentPushToken[${id}]` } },
        })),
    },
    plugins: [
      plugin({
        name: "listening",
        after: (event) => {
          if (event.type === "threw") {
            thrown.push(`${event.error}`);
          }
        },
      }),
    ],
    mode: "live",
  });

  const rang = pong.notification({
    kind: "activity",
    to: "user",
    data: {},
    access: "everyone",
    channels: { push: "now" },
    content: () => ({
      title: "Ann",
      text: "is calling",
      opens: link("https://acme.example"),
    }),
  });

  const { notify, worker } = pong.serve({ call: { rang } });

  await notify.call.rang({ to: ann }, { tx: "none" });
  await worker.run();

  const [found] = await notify.call.rang.explain({ to: ann });

  return { status: found?.channels.push.at(-1)?.outcome.status, thrown };
};

/** The SDK hands on what `fetch` of Node throws when a system call failed. */
const fail = (cause: object) => {
  const throwIt = async () => {
    throw new TypeError("fetch failed", {
      cause: Object.assign(new Error("connect"), cause),
    });
  };

  return () => ({
    sendPushNotificationsAsync: throwIt,
    getPushNotificationReceiptsAsync: throwIt,
  });
};

const connect = (code: string) => ({ code, syscall: "connect" });

test.each([
  ["there is no network", connect("ENETUNREACH")],
  ["the way there is blocked", connect("EHOSTUNREACH")],
  ["nobody answers the first knock", connect("ETIMEDOUT")],
  ["the certificate is over", { code: "CERT_HAS_EXPIRED" }],
  [
    "somebody in between signs for everybody",
    { code: "SELF_SIGNED_CERT_IN_CHAIN" },
  ],
  [
    "the name has two addresses, and none of them works",
    {
      code: "ETIMEDOUT",
      errors: [connect("ETIMEDOUT"), connect("ENETUNREACH")],
    },
  ],
])(
  "%s: nothing left, so the push waits, and somebody hears why",
  async (_, cause) => {
    expect(await push(fail(cause))).toEqual({
      status: "pending",
      thrown: [`Error: Expo cannot be reached: ${cause.code}`],
    });
  },
);

// The same codes. But the connection stood already, so Expo may have read all of it.
test.each([
  ["the way there breaks", { code: "EHOSTUNREACH", syscall: "read" }],
  ["nobody answers any more", { code: "ETIMEDOUT", syscall: "read" }],
  [
    "something else happened at one of two addresses",
    { code: "ECONNREFUSED", errors: [connect("ECONNREFUSED"), {}] },
  ],
])("%s after the request: nobody knows", async (_, cause) => {
  expect(await push(fail(cause))).toEqual({
    status: "indeterminate",
    thrown: [`Error: Expo: ${cause.code}`],
  });
});

test("the access token was pasted with a line break: nothing left, so the push waits, and nobody hears the token", async () => {
  expect(await push(() => new Expo({ accessToken: "secret\nID=1" }))).toEqual({
    status: "pending",
    thrown: [
      "Error: Expo cannot be asked, because the access token has characters that make no sense",
    ],
  });
});

test("the client cannot be made: nothing left, so the push waits, and somebody hears why", async () => {
  const client = () => {
    throw new Error("The token secret-1 makes no sense");
  };

  expect(await push(client)).toEqual({
    status: "pending",
    thrown: [
      "Error: The client of Expo cannot be made. Is its access token right?",
    ],
  });
});
