import { channel } from "@priemskiyyy/pong";
import type { Channel, Confirms } from "@priemskiyyy/pong";
import { sendWithExpo } from "@priemskiyyy/pong-expo";
import type { PushAddress, PushWords } from "@priemskiyyy/pong-expo";
import type { ChimeOptions } from "src/types/ChimeOptions";
import { writeEnvelope } from "src/writeEnvelope";

/**
 * Pushes that open a page of an app with Chime. Expo carries them, and the app's own Chime reads which page it is and checks it with the schema that you gave to `pages()`.
 *
 * @example
 * ```ts
 * import { Expo } from "expo-server-sdk";
 *
 * const push = chime({
 *   client: () => new Expo(),
 * });
 * ```
 */
export const chime = (
  options: ChimeOptions,
): Channel<
  PushAddress,
  PushWords,
  "never",
  Exclude<Confirms, string>,
  "page"
> =>
  channel({
    ...sendWithExpo<PushWords, "page">({
      ...options,
      toData: (message) => {
        const envelope = writeEnvelope(message);

        if (envelope === null) {
          return null;
        }

        return {
          chime: envelope,
          ...(message.unsubscribe !== null && {
            unsubscribe: message.unsubscribe,
          }),
        };
      },
    }),
    opens: "page",
    content: ({ title, text }): PushWords => ({ title, body: text }),
  });
