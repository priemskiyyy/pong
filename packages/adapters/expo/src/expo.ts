import { channel } from "@priemskiyyy/pong";
import type { Channel, Confirms } from "@priemskiyyy/pong";
import { sendWithExpo } from "src/sendWithExpo";
import type { ExpoOptions } from "src/types/ExpoOptions";
import type { PushAddress } from "src/types/PushAddress";
import type { PushContent } from "src/types/PushContent";

/**
 * Pushes with Expo, to every phone of a person. What is due together goes out in one request. A quarter of an hour later, Pong asks Expo what Apple and Google said, and that is how it learns that a token is dead.
 *
 * @example
 * ```ts
 * import { Expo } from "expo-server-sdk";
 *
 * const push = expo({
 *   client: () => new Expo(),
 * });
 * ```
 */
export const expo = (
  options: ExpoOptions,
): Channel<
  PushAddress,
  PushContent,
  "never",
  Exclude<Confirms, string>,
  "link"
> =>
  channel({
    ...sendWithExpo<PushContent>({
      ...options,
      toData: ({ content: { url }, unsubscribe }) => ({
        ...(url !== undefined && { url }),
        ...(unsubscribe !== null && { unsubscribe }),
      }),
    }),
    content: ({ title, text, link }): PushContent => ({
      title,
      body: text,
      url: link,
    }),
  });
