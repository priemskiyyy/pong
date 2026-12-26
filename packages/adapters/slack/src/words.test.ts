import { startApp } from "src/testing/startApp.fixture";
import { startSlack } from "src/testing/startSlack.fixture";
import { expect, onTestFinished, test } from "vitest";

const start = async (words?: { title?: string; text?: string }) => {
  const server = await startSlack();

  onTestFinished(server.close);

  return { ...server, ...startApp(server.client, words) };
};

test("the common words become a bold title, the text and the link", async () => {
  const { send, posted } = await start();

  await send();

  expect(posted).toMatchObject([
    {
      channel: "C0ORDERS",
      text: "*Order 7 is paid*\nAnn paid 20 euros\nhttps://acme.example/orders/7?from=slack&amp;for=team",
    },
  ]);
});

test("what somebody typed calls nobody, and is no link of its own", async () => {
  const { send, posted } = await start({
    title: "<!channel> <@U0BOB>",
    text: "<https://evil.example|https://acme.example> &lt;",
  });

  await send();

  const [post] = posted;

  expect(post?.text.split("\n").slice(0, 2)).toEqual([
    "*&lt;!channel&gt; &lt;@U0BOB&gt;*",
    "&lt;https://evil.example|https://acme.example&gt; &amp;lt;",
  ]);
});

test("a title with two lines stays bold, and one without a text leaves no empty line", async () => {
  const { send, posted } = await start({
    title: "Order 7\n is paid ",
    text: "",
  });

  await send();

  expect(posted[0]?.text.split("\n")[0]).toBe("*Order 7 is paid*");
  expect(posted[0]?.text.split("\n")).toHaveLength(2);
});

test("a message with blocks sends them, and its text for the phone", async () => {
  const { sendBlocks, posted } = await start();

  await sendBlocks();

  expect(posted).toMatchObject([
    {
      text: "Order 7",
      blocks: [
        { type: "header", text: { type: "plain_text", text: "Order 7" } },
      ],
    },
  ]);
});

test("half an emoji, which is what is left when a text is cut, does not stop a message", async () => {
  const { send, posted } = await start({
    text: "Ann paid \u{1f389}".slice(0, -1),
  });

  expect(await send()).toMatchObject({ status: "submitted" });
  expect(posted[0]?.text).toContain("\nAnn paid \ufffd\n");
});
