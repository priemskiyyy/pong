import { toRequest } from "src/sending/toRequest";
import { startApp } from "src/testing/startApp.fixture";
import { startTwilio } from "src/testing/startTwilio.fixture";
import type { SmsMessage } from "src/types/internal/SmsMessage";
import { expect, onTestFinished, test } from "vitest";

const now = Date.parse("2026-03-02T11:00:00Z");

const toMessage = (message: Partial<SmsMessage> = {}): SmsMessage => ({
  key: "sms:1",
  address: "+15551234567",
  content: { text: "Hello" },
  page: null,
  expires: new Date(now + 600_000),
  notification: { name: "news.offer", kind: "news" },
  group: null,
  unsubscribe: null,
  ...message,
});

test("Twilio gets the number, the words, and how long they are worth something", () => {
  expect(toRequest(toMessage(), { from: "Acme" }, now)).toEqual({
    to: "+15551234567",
    from: "Acme",
    body: "Hello",
    validityPeriod: 600,
  });
});

test("a messaging service and a webhook are handed on", () => {
  expect(
    toRequest(
      toMessage(),
      {
        from: { messagingServiceSid: "MG1" },
        statusCallback: "https://acme.example/webhooks/twilio",
      },
      now,
    ),
  ).toEqual({
    to: "+15551234567",
    messagingServiceSid: "MG1",
    body: "Hello",
    validityPeriod: 600,
    statusCallback: "https://acme.example/webhooks/twilio",
  });
});

test.each([
  ["a week", 604_800, 36_000],
  ["ten hours", 36_000, 36_000],
  ["half a second", 0.5, 1],
  ["nothing", -5, 1],
])(
  "%s is left: Twilio only takes from 1 to 36,000 seconds",
  (_, seconds, expected) => {
    const expires = new Date(now + seconds * 1000);

    expect(
      toRequest(toMessage({ expires }), { from: "Acme" }, now).validityPeriod,
    ).toBe(expected);
  },
);

test("news say how to get no more of them, because nobody can answer to a name", () => {
  const unsubscribe = "https://acme.example/leave?a=1&b=2";

  expect(
    toRequest(toMessage({ unsubscribe }), { from: "Acme" }, now).body,
  ).toBe(`Hello\nUnsubscribe: ${unsubscribe}`);
});

test("the common words are the title and the link, and a code goes out in its own words", async () => {
  const server = await startTwilio();

  onTestFinished(server.close);

  const { send, sendCode } = startApp({
    client: server.client,
    statusCallback: "https://acme.example/webhooks/twilio",
  });

  await send();
  await sendCode();

  expect(server.taken).toMatchObject([
    {
      To: "+15551234567",
      From: "Acme",
      Body: "Order 7 is paid https://acme.example/orders",
      StatusCallback: "https://acme.example/webhooks/twilio",
    },
    { Body: "123456 is your code" },
  ]);

  // The clock is the real one, so a little of the ten minutes is over.
  expect(server.taken[1]?.ValidityPeriod).toBeGreaterThan(560);
  expect(server.taken[1]?.ValidityPeriod).toBeLessThanOrEqual(600);
});
