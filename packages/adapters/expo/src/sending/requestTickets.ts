import { readFailure } from "src/readFailure";
import type { ExpoClient } from "src/types/internal/ExpoClient";
import type { OnePush } from "src/types/internal/OnePush";

/** One request, and either a ticket for each push or what went wrong. */
export const requestTickets = async (
  client: Pick<ExpoClient, "sendPushNotificationsAsync">,
  pushes: OnePush[],
) => {
  try {
    const tickets = await client.sendPushNotificationsAsync(pushes);

    return { tickets, failure: null };
  } catch (error) {
    return { tickets: null, failure: readFailure(error) };
  }
};
