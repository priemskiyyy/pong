import type { Confirmation } from "@priemskiyyy/pong";
import { createHmac } from "node:crypto";
import { startApp } from "src/testing/startApp.fixture";
import { startTwilio } from "src/testing/startTwilio.fixture";
import { twilioWebhook } from "src/twilioWebhook";
import type { TwilioWebhookOptions } from "src/types/TwilioWebhookOptions";
import Twilio from "twilio";
import {
  afterEach,
  beforeEach,
  expect,
  onTestFinished,
  test,
  vi,
} from "vitest";

const URL = "https://acme.example/webhooks/twilio?from=sms";
const TOKEN = "token";
const SID = "SM00000000000000000000000000000001";

/** Signed by hand, as the documentation says: the address, and then every field with its value, sorted by name. */
const sign = (
  fields: { [name: string]: string },
  { token = TOKEN, url = URL, change = fields } = {},
) => {
  const signed = Object.keys(fields)
    .sort()
    .map((name) => `${name}${fields[name]}`)
    .join("");

  return new Request("http://10.0.0.7:3000/webhooks/twilio?from=sms", {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "x-twilio-signature": createHmac("sha1", token)
        .update(`${url}${signed}`)
        .digest("base64"),
    },
    body: new URLSearchParams(change),
  });
};

const toFields = (status: string, error?: string) => ({
  AccountSid: "AC1",
  MessageSid: SID,
  MessageStatus: status,
  To: "+15551234567",
  ...(error !== undefined && { ErrorCode: error }),
});

const start = (
  options: Partial<TwilioWebhookOptions> & { after?: number } = {},
) => {
  const heard: { id: string; status: Confirmation["status"] }[] = [];
  const { after = 0, ...others } = options;
  let asked = 0;

  const handle = twilioWebhook({
    authToken: TOKEN,
    url: URL,
    validate: Twilio.validateRequest,
    confirm: async ({ id }, { status }) => {
      asked += 1;

      if (asked <= after) {
        return { status: "unknown-message" };
      }

      heard.push({ id, status });

      return { status: "recorded" };
    },
    ...others,
  });

  return { handle, heard, countAsked: () => asked };
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout"] });
});

afterEach(() => {
  vi.useRealTimers();
});

test.each([
  ["it arrived", toFields("delivered"), "delivered"],
  ["somebody read it", toFields("read"), "delivered"],
  ["it did not arrive", toFields("undelivered", "30003"), "refused"],
  ["it never left", toFields("failed", "30008"), "refused"],
  ["it was too late", toFields("canceled"), "refused"],
  [
    "somebody answered STOP before, so it did not arrive either",
    toFields("failed", "21610"),
    "unwanted",
  ],
  [
    "the phone was off, or there is none: Twilio does not say which, so nobody forgets the number",
    toFields("undelivered", "30005"),
    "refused",
  ],
])("%s: Pong hears it", async (_, fields, status) => {
  const { handle, heard } = start();
  const response = await handle(sign(fields));

  expect(response.status).toBe(200);
  expect(heard).toEqual([{ id: SID, status }]);
});

test.each([
  "accepted",
  "scheduled",
  "queued",
  "sending",
  "sent",
  "partially_delivered",
  "a_word_that_came_later",
])('"%s" is not the end of it, so Pong hears nothing', async (status) => {
  const { handle, countAsked } = start();
  const response = await handle(sign(toFields(status)));

  expect(response.status).toBe(200);
  expect(countAsked()).toBe(0);
});

test.each([
  ["with another token", sign(toFields("delivered"), { token: "other" })],
  [
    "for another address",
    sign(toFields("delivered"), { url: "https://evil.example" }),
  ],
  [
    "and then somebody changed it",
    sign(toFields("undelivered"), { change: toFields("delivered") }),
  ],
  [
    "not at all",
    new Request(URL, {
      method: "POST",
      body: new URLSearchParams(toFields("delivered")),
    }),
  ],
])("signed %s: 401, and nothing happens", async (_, request) => {
  const { handle, countAsked } = start();
  const response = await handle(request);

  expect(response.status).toBe(401);
  expect(countAsked()).toBe(0);
});

test("without a token everybody could sign, so it does not even look", async () => {
  const { handle, countAsked } = start({ authToken: "" });

  await expect(
    handle(sign(toFields("delivered"), { token: "" })),
  ).rejects.toThrow("twilioWebhook() needs the auth token of Twilio");

  expect(countAsked()).toBe(0);
});

test("what comes after a # in the address is not signed", async () => {
  const { handle, heard } = start({ url: `${URL}#rc=5&rp=all` });

  await handle(sign(toFields("delivered")));

  expect(heard).toHaveLength(1);
});

test("Twilio was faster than its own answer: the webhook asks again until Pong knows the message", async () => {
  const { handle, heard, countAsked } = start({ after: 2 });
  const response = handle(sign(toFields("delivered")));

  await vi.advanceTimersByTimeAsync(999);
  expect(countAsked()).toBe(1);

  await vi.advanceTimersByTimeAsync(2_001);

  expect((await response).status).toBe(200);
  expect(heard).toEqual([{ id: SID, status: "delivered" }]);
});

test("a message that nobody knows: the webhook gives up before Twilio does", async () => {
  const { handle, heard, countAsked } = start({ after: 100 });
  const response = handle(sign(toFields("delivered")));

  await vi.advanceTimersByTimeAsync(7_000);

  expect((await response).status).toBe(503);
  expect(countAsked()).toBe(4);
  expect(heard).toEqual([]);
});

test("the whole way: sent, delivered, and Pong knows it", async () => {
  vi.useRealTimers();

  const server = await startTwilio();

  onTestFinished(server.close);

  const { send, confirm } = startApp({ client: server.client });
  const { explain } = await send();

  expect(await explain()).toEqual({ status: "submitted", id: SID });

  const { handle } = start({ confirm });

  await handle(sign(toFields("delivered")));

  expect(await explain()).toEqual({ status: "delivered", id: SID });
});

test("the whole way: sent, and then Twilio finds out that they answered STOP. It did not arrive, and no SMS comes after it", async () => {
  vi.useRealTimers();

  const server = await startTwilio();

  onTestFinished(server.close);

  const { send, confirm } = startApp({ client: server.client });
  const { explain } = await send();
  const { handle } = start({ confirm });

  await handle(sign(toFields("failed", "21610")));

  const next = await send();

  expect(await explain()).toEqual({ status: "failed", reason: "unwanted" });
  expect(await next.explain()).toEqual({
    status: "dropped",
    by: "preferences",
  });
});
