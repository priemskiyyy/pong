import type { ChatPostMessageArguments } from "@slack/web-api";

/** The arguments of Slack are a union of messages with blocks and messages without. */
type Blocks = NonNullable<
  Extract<ChatPostMessageArguments, { blocks: unknown }>["blocks"]
>;

/**
 * What a message says. With `blocks`, Slack shows those, and `text` is what the notification on a phone and a screen reader say.
 *
 * `text` is written in the format of Slack, so `<!channel>` in it calls everybody. Replace `&`, `<` and `>` in what somebody typed.
 *
 * @example
 * ```ts
 * const content: SlackContent = {
 *   text: `Order ${order.id} is paid`,
 *   blocks: [
 *     { type: "header", text: { type: "plain_text", text: order.id } },
 *   ],
 * };
 * ```
 */
export type SlackContent = { text: string; blocks?: Blocks };
