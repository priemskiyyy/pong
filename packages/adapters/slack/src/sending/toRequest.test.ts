import { toRequest } from "src/sending/toRequest";
import type { SlackMessage } from "src/types/internal/SlackMessage";
import { expect, test } from "vitest";

const toMessage = (
  content: SlackMessage["content"],
  unsubscribe: string | null,
): SlackMessage => ({
  key: "slack:1",
  address: "U0ANN",
  content,
  page: null,
  expires: new Date("2026-01-02T12:00:00Z"),
  notification: { name: "news.offer", kind: "news" },
  group: null,
  unsubscribe,
});

const LEAVE = "<https://acme.example/leave?a=1&amp;b=2|Unsubscribe>";
const link = "https://acme.example/leave?a=1&b=2";

test("without a link to leave, Slack gets the content as it is", () => {
  expect(toRequest(toMessage({ text: "Hello" }, null))).toEqual({
    channel: "U0ANN",
    text: "Hello",
  });
});

test("news say how to get no more of them, and with blocks as well, because Slack shows only those", () => {
  const blocks = [{ type: "divider" }];

  expect(toRequest(toMessage({ text: "Hello" }, link))).toEqual({
    channel: "U0ANN",
    text: `Hello\n${LEAVE}`,
  });

  expect(toRequest(toMessage({ text: "Hello", blocks }, link))).toEqual({
    channel: "U0ANN",
    text: "Hello",
    blocks: [
      { type: "divider" },
      { type: "context", elements: [{ type: "mrkdwn", text: LEAVE }] },
    ],
  });
});

test("the address decides where it goes, whatever else the content says", () => {
  const content = {
    text: "Hello",
    channel: "C0SOMEBODYELSE",
    thread_ts: "1.1",
    blocks: [{ type: "divider" }],
  };

  expect(toRequest(toMessage(content, null))).toEqual({
    channel: "U0ANN",
    text: "Hello",
    blocks: [{ type: "divider" }],
  });
});

test("no blocks are as good as none, or nobody would see the link to leave", () => {
  expect(toRequest(toMessage({ text: "Hello", blocks: [] }, link))).toEqual({
    channel: "U0ANN",
    text: `Hello\n${LEAVE}`,
  });
});
