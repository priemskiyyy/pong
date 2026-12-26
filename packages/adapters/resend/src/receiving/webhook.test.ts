import type { Confirmation } from "@priemskiyyy/pong";
import { Resend } from "resend";
import { resendWebhook } from "src/resendWebhook";
import { SECRET } from "src/testing/SECRET.fixture";
import { sign } from "src/testing/sign.fixture";
import { expect, test } from "vitest";

const start = ({
  knows = true,
  key = "re_test",
  secret = SECRET,
}: { knows?: boolean; key?: string; secret?: string } = {}) => {
  const heard: { id: string; status: Confirmation["status"] }[] = [];

  const handle = resendWebhook({
    client: () => new Resend(key),
    secret,
    confirm: async ({ id }, { status }) => {
      heard.push({ id, status });

      if (knows) {
        return { status: "recorded" };
      }

      return { status: "unknown-message" };
    },
  });

  return { heard, handle };
};

const toEvent = (
  type: string,
  {
    created = new Date(),
    ...data
  }: { created?: Date; [field: string]: unknown } = {},
) => ({
  type,
  created_at: new Date().toISOString(),
  data: {
    email_id: "email-1",
    created_at: created.toISOString(),
    from: "hi@acme.com",
    to: ["ann@example.com"],
    subject: "Hello",
    tags: { notification: "chat_newMessage" },
    ...data,
  },
});

const bounce = (type: string, subType: string) =>
  toEvent("email.bounced", { bounce: { type, subType, message: "" } });

test.each([
  ["it arrived", toEvent("email.delivered"), "delivered"],
  ["somebody calls it spam", toEvent("email.complained"), "complained"],
  ["nobody has this address", bounce("Permanent", "General"), "address-gone"],
  ["the mailbox is full", bounce("Transient", "MailboxFull"), "refused"],
  ["the words are refused", bounce("Permanent", "MessageRejected"), "refused"],
  [
    "it never left",
    toEvent("email.failed", { failed: { reason: "" } }),
    "refused",
  ],
  [
    "Resend does not send there any more",
    toEvent("email.suppressed", { suppressed: { message: "", type: "" } }),
    "refused",
  ],
])("%s: Pong hears it", async (_, event, status) => {
  const { heard, handle } = start();
  const response = await handle(sign(event));

  expect(response.status).toBe(200);
  expect(heard).toEqual([{ id: "email-1", status }]);
});

test.each([
  "email.sent",
  "email.opened",
  "email.delivery_delayed",
  "contact.created",
])("%s is of no interest", async (type) => {
  const { heard, handle } = start();
  const response = await handle(sign(toEvent(type)));

  expect(response.status).toBe(200);
  expect(heard).toEqual([]);
});

const delivered = toEvent("email.delivered");

test.each([
  ["signed with another secret", sign(delivered, { secret: "whsec_AAAA" })],
  [
    "changed on its way",
    sign(delivered, { change: (body) => body.replace("email-1", "email-2") }),
  ],
  [
    "six minutes old",
    sign(delivered, { time: Math.floor(Date.now() / 1000) - 360 }),
  ],
  [
    "not signed at all",
    new Request("https://app.example", {
      method: "POST",
      body: JSON.stringify(delivered),
    }),
  ],
])("%s: nobody believes it", async (_, request) => {
  const { heard, handle } = start();
  const response = await handle(request);

  expect(response.status).toBe(401);
  expect(heard).toEqual([]);
});

test("without a secret, nobody can tell who it is from, and that is an error of the app", async () => {
  const { heard, handle } = start({ secret: "" });

  await expect(handle(sign(delivered))).rejects.toThrow(
    "Secret can't be empty",
  );
  expect(heard).toEqual([]);
});

test("a key that was pasted with a line break is an error of the app, and never ends up in a log", async () => {
  const { heard, handle } = start({ key: "re_secret\nFROM=hi@acme.com" });
  const response = handle(sign(toEvent("email.delivered")));

  await expect(response).rejects.toThrow("The client of Resend");
  await expect(response).rejects.not.toThrow("re_secret");
  expect(heard).toEqual([]);
});

test("Resend is faster than its own answer: it has to come again", async () => {
  const { handle } = start({ knows: false });

  expect((await handle(sign(delivered))).status).toBe(503);
});

test.each([
  ["Pong has forgotten it", { created: new Date(Date.now() - 4_000_000) }],
  ["somebody else sent it", { tags: { newsletter: "may" } }],
  ["it has no tags", { tags: undefined }],
])("%s: it does not have to come again", async (_, data) => {
  const { handle } = start({ knows: false });
  const response = await handle(sign(toEvent("email.delivered", data)));

  expect(response.status).toBe(200);
});
