import { createEmail } from "src/testing/createEmail.fixture";
import { expect, test } from "vitest";

const render = (content: object) =>
  createEmail("https://api.example")["~pong"].implementation.render?.(content);

test("React becomes HTML and text, and the sender is written down with it", async () => {
  const email = await render({ subject: "Hello", body: <p>Hello & bye</p> });

  expect(email).toMatchObject({
    from: "Acme <hi@acme.com>",
    subject: "Hello",
    text: "Hello & bye",
    attachments: [],
  });

  expect(email).toHaveProperty("html", expect.stringContaining("&amp; bye"));
});

test("one email has another sender", async () => {
  const email = await render({
    from: "Bob <bob@acme.com>",
    subject: "Hello",
    body: <p />,
  });

  expect(email).toMatchObject({ from: "Bob <bob@acme.com>" });
});

test("a large attachment comes out as it went in", async () => {
  const content = Uint8Array.from({ length: 300_000 }, (_, index) => index);

  const email = await render({
    subject: "",
    body: <p />,
    attachments: [{ name: "large", content }],
  });

  expect(email).toMatchObject({
    attachments: [
      { name: "large", content: Buffer.from(content).toString("base64") },
    ],
  });
});

test("what an email of ours cannot have goes to nobody: a helper that also names a bcc compiles", async () => {
  const email = await render({
    subject: "Hello",
    body: <p />,
    cc: ["ann@acme.com"],
    replyTo: "bob@acme.com",
    bcc: ["eve@example.com"],
    to: "eve@example.com",
    scheduledAt: "in 1 hour",
  });

  expect(email).toMatchObject({
    from: "Acme <hi@acme.com>",
    cc: ["ann@acme.com"],
    replyTo: "bob@acme.com",
  });

  expect(email).not.toHaveProperty("bcc");
  expect(email).not.toHaveProperty("to");
  expect(email).not.toHaveProperty("scheduledAt");
});
