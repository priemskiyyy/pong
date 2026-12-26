import type { WebClient } from "@slack/web-api";

/** The part of the SDK that posts. */
export type SlackClient = { chat: Pick<WebClient["chat"], "postMessage"> };
