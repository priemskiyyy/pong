import { WebClient } from "@slack/web-api";
import { startApp } from "src/testing/startApp.fixture";
import { startSlack } from "src/testing/startSlack.fixture";
import { afterEach, expect, onTestFinished, test, vi } from "vitest";

afterEach(() => {
  vi.restoreAllMocks();
});

const start = async () => {
  const server = await startSlack();

  onTestFinished(server.close);

  return { ...server, ...startApp(server.client) };
};

const PRINTERS: ("log" | "info" | "warn" | "error" | "debug")[] = [
  "log",
  "info",
  "warn",
  "error",
  "debug",
];

const UNKNOWN = { status: "indeterminate", reason: "crashed" };

test.each(["channel_not_found", "is_archived"])(
  '"%s" means that the channel is gone',
  async (word) => {
    const { send, refuseWith, thrown } = await start();

    refuseWith(word);

    expect(await send()).toEqual({ status: "failed", reason: "address-gone" });
    expect(thrown).toEqual([]);
  },
);

test.each([
  "not_in_channel",
  "msg_blocks_too_long",
  "invalid_blocks",
  "restricted_action_read_only_channel",
  "a_word_that_came_later",
])(
  '"%s" is the fault of this message, and it is not sent again',
  async (word) => {
    const { send, refuseWith, worker, countRequests } = await start();

    refuseWith(word);

    expect(await send()).toEqual({ status: "failed", reason: "refused" });

    await worker.run();
    expect(countRequests()).toBe(1);
  },
);

test.each(["ratelimited", "rate_limited", "service_unavailable"])(
  '"%s" passes, so the message waits, and nobody has to do anything',
  async (word) => {
    const { send, refuseWith, thrown } = await start();

    refuseWith(word);

    expect(await send()).toMatchObject({ status: "pending" });
    expect(thrown).toEqual([]);
  },
);

test.each([
  "invalid_auth",
  "token_revoked",
  "missing_scope",
  "not_authed",
  "team_added_to_org",
  "two_factor_setup_required",
  "enterprise_is_restricted",
  "accesslimited",
  "team_not_found",
  "method_deprecated",
  "deprecated_endpoint",
])(
  '"%s" is the fault of the token or the workspace: the message waits, and somebody hears why',
  async (word) => {
    const { send, refuseWith, thrown } = await start();

    refuseWith(word);

    expect(await send()).toMatchObject({ status: "pending" });
    expect(thrown).toEqual([`Error: Slack: ${word}`]);
  },
);

test.each([
  [
    "Slack broke",
    { status: 200, body: '{"ok":false,"error":"internal_error"}' },
  ],
  ["the answer is a page", { status: 200, body: "<html>Ann paid</html>" }],
  ["the answer is nothing", { status: 200, body: "" }],
  ["the answer has no word", { status: 200, body: '{"ok":false}' }],
  ["something in between broke", { status: 502, body: "Ann paid" }],
  ["the connection broke", null],
])(
  "%s: the message may be there, so nobody claims to know, and the error repeats nothing of it",
  async (_, reply) => {
    const { send, replyWith, thrown } = await start();

    replyWith(reply);

    expect(await send()).toEqual(UNKNOWN);
    expect(thrown).toHaveLength(1);
    expect(thrown.join()).not.toMatch(/Ann|html|xoxb/);
  },
);

test.each([
  ["an address that is not the one of Slack", { status: 404, body: "" }],
  [
    "a page to log in to the network",
    { status: 302, body: "", headers: { location: "https://hotel.example" } },
  ],
])(
  "%s answers: Slack took nothing, so the message waits, and somebody hears it",
  async (_, reply) => {
    const { send, replyWith, thrown } = await start();

    replyWith(reply);

    expect(await send()).toMatchObject({ status: "pending" });
    expect(thrown).toEqual([`Error: Slack: status ${reply.status}`]);
  },
);

test("if Slack has enough but does not say how long, the message waits as well", async () => {
  const { send, replyWith, thrown } = await start();

  replyWith({ status: 429, body: "" });

  expect(await send()).toMatchObject({ status: "pending" });
  expect(thrown).toEqual([]);
});

test("the time that Slack names is the one that Pong waits", async () => {
  const { send, behave } = await start();
  const before = Date.now();

  behave("busy");

  const outcome = await send();

  expect(outcome?.status).toBe("pending");

  const wait =
    outcome?.status === "pending" ? outcome.until.getTime() - before : 0;

  expect(wait).toBeGreaterThanOrEqual(30_000);
  expect(wait).toBeLessThan(60_000);
});

test("nobody can reach Slack: nothing left, so the message waits", async () => {
  const server = await startSlack();

  await server.close();

  const { send, thrown } = startApp(server.client);

  expect(await send()).toMatchObject({ status: "pending" });
  expect(thrown).toEqual([
    "Error: Slack cannot be reached, or the token has characters that make no sense",
  ]);
});

test("a token with a line break never leaves, and nobody reads it in a log", async () => {
  const server = await startSlack();

  onTestFinished(server.close);

  const { send, thrown } = startApp((settings) =>
    server.client(settings, {
      headers: { Authorization: "Bearer xoxb-secret\nmore" },
    }),
  );

  expect(await send()).toMatchObject({ status: "pending" });
  expect(server.countRequests()).toBe(0);
  expect(thrown).toHaveLength(1);
  expect(thrown.join()).not.toContain("xoxb");
});

test("a token that is broken in the middle never gets into the log of the SDK either", async () => {
  const printed: unknown[] = [];

  for (const name of PRINTERS) {
    vi.spyOn(console, name).mockImplementation((...words) => {
      printed.push(...words);
    });
  }

  const { send, thrown } = startApp(
    (settings) => new WebClient("xoxb-secret\nmore", settings),
  );

  expect(await send()).toMatchObject({ status: "pending" });
  expect(printed).toEqual([]);

  expect(thrown).toEqual([
    "Error: The token of Slack has characters that make no sense",
  ]);
});

test("a token with a line break at its end is fine, because a file ends with one", async () => {
  const server = await startSlack();

  onTestFinished(server.close);

  const { send } = startApp(
    (settings) =>
      new WebClient("xoxb-test\n", { ...settings, slackApiUrl: server.url }),
  );

  expect(await send()).toMatchObject({ status: "submitted" });
});

test("a certificate that nobody trusts: Node looks before the first byte, so the message waits", async () => {
  const { send, thrown } = startApp(() => ({
    chat: {
      postMessage: () =>
        Promise.reject(
          Object.assign(new Error("A request error occurred: fetch failed"), {
            code: "slack_webapi_request_error",
            original: new TypeError("fetch failed", {
              cause: { code: "DEPTH_ZERO_SELF_SIGNED_CERT" },
            }),
          }),
        ),
    },
  }));

  expect(await send()).toMatchObject({ status: "pending" });
  expect(thrown).toHaveLength(1);
});

test("a second message for one channel waits for a second, and one for another channel does not", async () => {
  const { send, posted } = await start();

  await send("C0ORDERS");

  expect(await send("C0ORDERS")).toMatchObject({ status: "pending" });
  expect(await send("C0ALERTS")).toMatchObject({ status: "submitted" });

  expect(posted.map(({ channel }) => channel)).toEqual([
    "C0ORDERS",
    "C0ALERTS",
  ]);
});
