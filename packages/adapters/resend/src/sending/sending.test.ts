import { Resend } from "resend";
import { createEmail } from "src/testing/createEmail.fixture";
import { toMessage } from "src/testing/message.fixture";
import { startApp } from "src/testing/startApp.fixture";
import { startResend } from "src/testing/startResend.fixture";
import type { EmailMessage } from "src/types/internal/EmailMessage";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

let server: Awaited<ReturnType<typeof startResend>>;

beforeEach(async () => {
  server = await startResend();
  vi.useFakeTimers({ toFake: ["Date"], now: Date.now() });
});

afterEach(async () => {
  vi.useRealTimers();
  await server.close();
});

const { signal } = new AbortController();

const getImplementation = () => createEmail(server.url)["~pong"].implementation;

const send = (message: EmailMessage) =>
  getImplementation().send({ ...message, signal });

const sendBatch = (messages: EmailMessage[], key = "email:batch") =>
  getImplementation().batch?.send({ key, messages, signal });

/** What each request was, and what was in it. */
const listRequests = () =>
  server.requests.map(({ path, key, emails }) => ({
    path,
    key,
    to: emails.map((email) => email.to),
  }));

/** A whole app, with the real SDK and the server of this test. */
const startWithServer = () =>
  startApp(() => new Resend("re_test", { baseUrl: server.url }));

const file = { attachments: [{ name: "a.txt", content: btoa("hello") }] };

test("everything that Resend needs is in the request", async () => {
  const answer = await send(
    toMessage("ann", {
      group: { id: "1f2e" },
      unsubscribe: "https://app.example/leave?token=1",
      content: { replyTo: "help@acme.com", cc: ["bob@example.com"], ...file },
    }),
  );

  expect(answer).toEqual({ status: "submitted", id: "email-1" });

  expect(server.requests).toEqual([
    {
      path: "/emails",
      key: "email:ann",
      emails: [
        {
          from: "Acme <hi@acme.com>",
          to: "ann@example.com",
          subject: "Hello ann",
          html: "<p>ann</p>",
          text: "ann",
          reply_to: "help@acme.com",
          cc: ["bob@example.com"],
          headers: {
            "List-Unsubscribe": "<https://app.example/leave?token=1>",
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
            References: "<1f2e@pong>",
          },
          tags: [{ name: "notification", value: "chat_newMessage" }],
          attachments: [{ filename: "a.txt", content: btoa("hello") }],
        },
      ],
    },
  ]);
});

test("a batch is one request with one key, and if one of them is refused, every answer belongs to its email", async () => {
  server.behave("refused", "bob@example.com");

  const answers = await sendBatch([
    toMessage("ann"),
    toMessage("bob"),
    toMessage("cleo"),
  ]);

  expect(answers).toEqual([
    { status: "submitted", id: "email-1" },
    { status: "rejected", reason: "refused" },
    { status: "submitted", id: "email-2" },
  ]);
  expect(listRequests()).toEqual([
    {
      path: "/emails/batch",
      key: "email:batch",
      to: ["ann@example.com", "bob@example.com", "cleo@example.com"],
    },
  ]);
});

test("Resend takes no attachments in a batch: such an email goes alone, and the others together", async () => {
  const { sendReceipt, worker, errors, explain } = startWithServer();

  await sendReceipt("ann", "file", "cleo");
  await worker.run();

  const requests = listRequests()
    .map(({ path, to }) => ({ path, to: to.sort() }))
    .sort((one, other) => one.path.localeCompare(other.path));

  expect(requests).toEqual([
    { path: "/emails", to: ["file@example.com"] },
    { path: "/emails/batch", to: ["ann@example.com", "cleo@example.com"] },
  ]);
  expect(errors).toEqual([]);
  expect(await explain("file", "receipt")).toMatchObject({
    status: "submitted",
  });
});

test("the connection breaks for one attachment: Resend is asked again only about that one", async () => {
  const { sendReceipt, worker, explain } = startWithServer();

  server.behave("timeout", "file@example.com");
  await sendReceipt("ann", "file", "cleo");
  await worker.run();

  expect(await explain("ann", "receipt")).toMatchObject({
    status: "submitted",
  });
  expect(await explain("file", "receipt")).toMatchObject({ status: "pending" });

  server.behave("works", "file@example.com");
  vi.setSystemTime(Date.now() + 60_000);
  await worker.run();

  expect(await explain("file", "receipt")).toMatchObject({
    status: "submitted",
  });
  expect(listRequests().map(({ path }) => path)).toEqual(
    expect.arrayContaining(["/emails", "/emails/batch", "/emails"]),
  );
  expect(listRequests()).toHaveLength(3);
  expect(server.taken).toHaveLength(3);
});

test("Resend refuses the whole batch, and takes it the next time: nobody gets it twice", async () => {
  const messages = [toMessage("ann"), toMessage("bob")];

  server.reply({
    status: 422,
    body: { statusCode: 422, name: "validation_error", message: "" },
    path: "/emails/batch",
  });

  server.behave("timeout", "bob@example.com");

  // Whatever it says, or if it throws: the same batch can come again.
  await Promise.allSettled([sendBatch(messages)]);
  server.reply(null);
  server.behave("works", "bob@example.com");
  await sendBatch(messages);

  expect(server.taken.map(({ to }) => to)).toEqual([
    "ann@example.com",
    "bob@example.com",
  ]);
});

test("Resend forgets to say what became of one of them: nobody claims to know", async () => {
  server.reply({ status: 200, body: { data: [{ id: "one" }], errors: [] } });

  const unknown = new Error("Resend took 1 emails of 2 and refused 0");

  expect(await sendBatch([toMessage("ann"), toMessage("bob")])).toEqual([
    unknown,
    unknown,
  ]);
});

test("nobody asks for a client before something is sent", () => {
  expect(() => createEmail("this is no address")).not.toThrow();
});

test("a title with line breaks becomes a subject in one line, because Resend refuses anything else", async () => {
  await send(
    toMessage("ann", { content: { subject: "Lunch?\r\n\n  At noon\n" } }),
  );

  await sendBatch([
    toMessage("bob", { content: { subject: "Lunch?\nAt noon" } }),
  ]);

  expect(
    server.requests.flatMap(({ emails }) =>
      emails.map(({ subject }) => subject),
    ),
  ).toEqual(["Lunch? At noon", "Lunch? At noon"]);
});

// The SDK hands on the body of an error as it is, and forgets the status of the response.
test.each([
  { status: 500, body: { name: "internal_server_error", message: "Broken" } },
  { status: 429, body: { message: "Too many requests" } },
  { status: 502, body: {} },
])(
  "status $status, and its body does not repeat the status: nobody knows",
  async (reply) => {
    server.reply(reply);

    await expect(send(toMessage("ann"))).rejects.toThrow("Resend: ");
  },
);
