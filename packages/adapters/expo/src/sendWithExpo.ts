import type { Opens, Outgoing } from "@priemskiyyy/pong";
import { makeClient } from "src/makeClient";
import { PUSH_ADDRESS } from "src/PUSH_ADDRESS";
import { checkReceipts } from "src/receiving/checkReceipts";
import { preparePush } from "src/sending/preparePush";
import { sendPushes } from "src/sending/sendPushes";
import type { ExpoOptions } from "src/types/ExpoOptions";
import type { ExpoSender } from "src/types/ExpoSender";
import type { PushAnswer } from "src/types/internal/PushAnswer";
import type { PushAddress } from "src/types/PushAddress";
import type { PushWords } from "src/types/PushWords";

/** Up to so many pushes in one request. */
const MAX = 100;

const getProblem = () =>
  new Error("The client of Expo cannot be made. Is its access token right?");

/**
 * For a push that carries data of your own. This is all of a channel but its words: the phones, the requests, and what became of them. `toData` says what the app on the phone gets, or `null` if no phone could read it, and then that push is refused. If it throws, that push waits and is tried again, like one whose words cannot be written.
 *
 * @example
 * ```ts
 * const push = channel({
 *   ...sendWithExpo<PushWords, "page">({
 *     client: () => new Expo(),
 *     toData: ({ page }) => ({ page }),
 *   }),
 *   opens: "page",
 *   content: ({ title, text }) => ({ title, body: text }),
 * });
 * ```
 */
export const sendWithExpo = <
  Content extends PushWords,
  Opening extends Opens = "link",
>({
  client,
  rate,
  toData,
}: ExpoOptions & {
  toData: (
    message: Outgoing<PushAddress, Content, Opening>,
  ) => { [name: string]: unknown } | null;
}): ExpoSender<Content, Opening> => {
  const sendAll = async (
    messages: Outgoing<PushAddress, Content, Opening>[],
  ): Promise<(PushAnswer | Error)[]> => {
    const made = makeClient(client);

    if (made === null) {
      // Without a client nothing left, so the pushes can wait.
      const answer: PushAnswer = { status: "busy", because: getProblem() };

      return messages.map(() => answer);
    }

    return sendPushes(
      made,
      messages.map((message) => preparePush(message, toData)),
    );
  };

  return {
    address: PUSH_ADDRESS,
    send: async (message) => {
      const [answer] = await sendAll([message]);

      if (answer instanceof Error) {
        throw answer;
      }

      return answer ?? { status: "rejected", reason: "refused" };
    },
    batch: { max: MAX, send: async ({ messages }) => sendAll(messages) },
    confirms: {
      after: "15m",
      check: async (messages) => {
        const made = makeClient(client);

        if (made === null) {
          throw getProblem();
        }

        return checkReceipts(made, messages);
      },
    },
    ...(rate !== undefined && { rate: { total: rate } }),
  };
};
