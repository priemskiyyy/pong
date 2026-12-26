import { channel } from "@priemskiyyy/pong";
import type { Answer, Channel } from "@priemskiyyy/pong";
import { makeClient } from "src/makeClient";
import { judgeFailure } from "src/sending/judgeFailure";
import { toRequest } from "src/sending/toRequest";
import { toWords } from "src/sending/toWords";
import { SLACK_ADDRESS } from "src/SLACK_ADDRESS";
import type { SlackClient } from "src/types/internal/SlackClient";
import type { SlackMessage } from "src/types/internal/SlackMessage";
import type { SlackContent } from "src/types/SlackContent";
import type { SlackOptions } from "src/types/SlackOptions";

const post = async (
  { chat }: SlackClient,
  message: SlackMessage,
): Promise<Answer | Error> => {
  try {
    const { ts } = await chat.postMessage(toRequest(message));

    // The channel is left out: an id is told to every plugin, and nobody learns an address there.
    return { status: "submitted", id: ts };
  } catch (error) {
    return judgeFailure(error);
  }
};

/**
 * Messages in Slack, for a channel or a person. Slack knows no key that would make a second request safe. So if nobody knows whether a message was posted, Pong does not post it again.
 *
 * @example
 * ```ts
 * import { WebClient } from "@slack/web-api";
 *
 * const alerts = slack({
 *   client: (settings) => new WebClient(process.env.SLACK_TOKEN, settings),
 * });
 * ```
 */
export const slack = ({
  client,
  rate,
}: SlackOptions): Channel<string, SlackContent, "never", "never", "link"> =>
  channel({
    address: SLACK_ADDRESS,
    content: toWords,
    send: async (message) => {
      const made = makeClient(client);

      if (made.status === "useless") {
        return { status: "busy", because: made.because };
      }

      const answer = await post(made.client, message);

      if (answer instanceof Error) {
        throw answer;
      }

      return answer;
    },
    rate: { address: "1/s", ...(rate !== undefined && { total: rate }) },
  });
