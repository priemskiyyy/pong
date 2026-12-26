import { escapeText } from "src/sending/escapeText";
import type { SlackMessage } from "src/types/internal/SlackMessage";

/** Half an emoji is what is left when a text is cut. The SDK cannot send that. */
const toWhole = (text: string) => text.replaceAll(/\p{Surrogate}/gu, "\ufffd");

/** What Slack gets, and nothing else that the content may have: a `channel` in it would be another address. Slack has no button of its own for people who want no more news, so the link to leave is part of the message. */
export const toRequest = ({
  address,
  content: { text, blocks = [] },
  unsubscribe,
}: SlackMessage) => {
  const words = toWhole(text);

  if (unsubscribe === null) {
    return {
      channel: address,
      text: words,
      ...(blocks.length > 0 && { blocks }),
    };
  }

  const leave = `<${escapeText(unsubscribe)}|Unsubscribe>`;

  if (blocks.length === 0) {
    return { channel: address, text: `${words}\n${leave}` };
  }

  return {
    channel: address,
    text: words,
    blocks: [
      ...blocks,
      { type: "context", elements: [{ type: "mrkdwn", text: leave }] },
    ],
  };
};
