import { readFailure } from "src/readFailure";
import { readReceipts } from "src/receiving/readReceipts";
import { toError } from "src/toError";
import type { ExpoClient } from "src/types/internal/ExpoClient";

/** The most that the SDK asks about in one request. A hundred people can have more phones than that. */
const MAX = 300;

const cut = (ids: string[]) =>
  Array.from({ length: Math.ceil(ids.length / MAX) }, (_, index) =>
    ids.slice(index * MAX, (index + 1) * MAX),
  );

/** Asks Expo what Apple and Google said. */
export const checkReceipts = async (
  client: Pick<ExpoClient, "getPushNotificationReceiptsAsync">,
  messages: { id: string }[],
) => {
  try {
    const answers = await Promise.all(
      cut(messages.map(({ id }) => id)).map((ids) =>
        client.getPushNotificationReceiptsAsync(ids),
      ),
    );

    return answers.flatMap(readReceipts);
  } catch (error) {
    throw toError(readFailure(error));
  }
};
