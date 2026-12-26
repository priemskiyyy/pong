import { Resend } from "resend";
import { createEmail } from "src/testing/createEmail.fixture";
import { toMessage } from "src/testing/message.fixture";
import { startApp } from "src/testing/startApp.fixture";
import { startResend } from "src/testing/startResend.fixture";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const START = Date.parse("2026-03-02T11:00:00Z");

const WHY =
  "Resend refuses the sender. Is its domain verified, and is it an address?";

let server: Awaited<ReturnType<typeof startResend>>;

beforeEach(async () => {
  server = await startResend();
  vi.useFakeTimers({ toFake: ["Date"], now: START });
});

afterEach(async () => {
  vi.useRealTimers();
  await server.close();
});

// Resend remembers for a day that it refused a batch, so the next one needs a key of its own.
test.each([
  { name: "one email", ids: ["ann"] },
  { name: "a batch", ids: ["ann", "bob"] },
])(
  "$name from a domain that is not verified yet waits, and goes once when it is",
  async ({ ids }) => {
    const { send, worker, errors, explain } = startApp(
      () => new Resend("re_test", { baseUrl: server.url }),
    );

    server.verify(false);
    await send(...ids);
    await worker.run();

    expect(await explain("ann")).toMatchObject({ status: "pending" });
    expect(new Set(errors)).toEqual(new Set([`Error: ${WHY}`]));

    server.verify(true);
    vi.setSystemTime(START + 60_000);
    await worker.run();

    expect(await explain("ann")).toMatchObject({ status: "submitted" });
    expect(server.taken).toHaveLength(ids.length);
  },
);

// Word for word what Resend said on 25 December 2026.
test.each([
  "The domain example.com is not verified. Please, add and verify your domain on https://resend.com/domains",
  "Invalid `from` field. The email address needs to follow the `email@example.com` or `Name <email@example.com>` format.",
])("in a batch, only the sender is wrong: %s", async (message) => {
  server.reply({
    status: 202,
    body: { data: [{ id: "one" }], errors: [{ index: 1, message }] },
  });

  expect(await sendTwo()).toEqual([
    { status: "submitted", id: "one" },
    { status: "busy", because: new Error(WHY) },
  ]);
});

test.each([
  "Invalid `to` field. The email address needs to follow the `email@example.com` or `Name <email@example.com>` format.",
  "Missing `subject` field.",
  "Tags should only contain ASCII letters, numbers, underscores, or dashes.",
])("in a batch, this email will never go: %s", async (message) => {
  server.reply({
    status: 202,
    body: { data: [{ id: "one" }], errors: [{ index: 1, message }] },
  });

  expect(await sendTwo()).toEqual([
    { status: "submitted", id: "one" },
    { status: "rejected", reason: "refused" },
  ]);
});

test("a single email whose sender is no address waits as well", async () => {
  server.reply({
    status: 422,
    body: {
      statusCode: 422,
      name: "validation_error",
      message:
        "Invalid `from` field. The email address needs to follow the `email@example.com` or `Name <email@example.com>` format.",
    },
  });

  const { signal } = new AbortController();

  const answer = createEmail(server.url)["~pong"].implementation.send({
    ...toMessage("ann"),
    signal,
  });

  expect(await answer).toEqual({ status: "busy", because: new Error(WHY) });
});

const sendTwo = () => {
  const { signal } = new AbortController();

  return createEmail(server.url)["~pong"].implementation.batch?.send({
    key: "email:batch",
    messages: [toMessage("ann"), toMessage("bob")],
    signal,
  });
};
