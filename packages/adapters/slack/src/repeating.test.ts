import { WebClient } from "@slack/web-api";
import { startApp } from "src/testing/startApp.fixture";
import { startSlack } from "src/testing/startSlack.fixture";
import type { SlackOptions } from "src/types/SlackOptions";
import { expect, onTestFinished, test } from "vitest";

const start = async () => {
  const server = await startSlack();

  onTestFinished(server.close);

  return server;
};

/** As short as the SDK can wait, so that a test sees what it would do in half an hour. */
const QUICK = { retries: 3, minTimeout: 1, maxTimeout: 1 };

test.each<{
  name: string;
  change: (server: Awaited<ReturnType<typeof start>>) => SlackOptions["client"];
}>([
  {
    name: "repeats a request that failed",
    change: (server) => (settings) =>
      server.client(settings, { retryConfig: QUICK }),
  },
  {
    name: "waits by itself when Slack has enough, and repeats then",
    change: (server) => (settings) =>
      server.client(settings, { rejectRateLimitedCalls: false }),
  },
  {
    name: "was made without the settings",
    change: () => () => new WebClient("xoxb-test"),
  },
])(
  "nothing is posted with a client that $name, and somebody hears what to do",
  async ({ change }) => {
    const server = await start();
    const { send, thrown } = startApp(change(server));

    server.behave("crash-after-submit");

    expect(await send()).toMatchObject({ status: "pending" });
    expect(server.posted).toEqual([]);

    expect(thrown).toEqual([
      expect.stringContaining(
        "client: (settings) => new WebClient(token, settings)",
      ),
    ]);
  },
);

test("the SDK itself posts several times if only the answers get lost, and that is why", async () => {
  const server = await start();

  server.behave("crash-after-submit");

  await expect(
    server
      .client(
        {
          retryConfig: { retries: 0 },
          rejectRateLimitedCalls: true,
          timeout: 5_000,
        },
        { retryConfig: QUICK },
      )
      .chat.postMessage({ channel: "C0ORDERS", text: "Order 7 is paid" }),
  ).rejects.toThrow();

  expect(server.posted).toHaveLength(4);
});

test("with the settings, a message whose answer got lost is there once, and Pong says that nobody knows", async () => {
  const server = await start();
  const { send, worker } = startApp(server.client);

  server.behave("crash-after-submit");

  expect(await send()).toEqual({ status: "indeterminate", reason: "crashed" });

  server.behave("works");
  await worker.run();

  expect(server.posted).toHaveLength(1);
});

test("a client that is not of the SDK is asked as it is, and the id does not say who got it", async () => {
  const { send } = startApp(() => ({
    chat: { postMessage: async () => ({ ok: true, channel: "C1", ts: "7.1" }) },
  }));

  expect(await send()).toEqual({ status: "submitted", id: "7.1" });
});

test("a client that cannot be made keeps the message, and nobody reads the token in a log", async () => {
  const { send, thrown } = startApp(() => {
    throw new Error("xoxb-secret is wrong");
  });

  expect(await send()).toMatchObject({ status: "pending" });

  expect(thrown).toEqual([
    "Error: The client of Slack cannot be made. Is its token right?",
  ]);
});
