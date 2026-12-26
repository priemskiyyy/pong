import { getToday } from "src/engine/getToday";
import { lockPerson } from "src/engine/people/lockPerson";
import { writePreference } from "src/engine/people/writePreference";
import type { Engine } from "src/types/internal/Engine";

/** The page behind the link in every news message. */
export const unsubscribe = async (
  { app, store }: Engine,
  token: string,
): Promise<{ status: "done" } | { status: "unknown-token" }> =>
  store.transaction(async (transaction) => {
    const known = await transaction.tokens.read(token);

    if (known === null) {
      return { status: "unknown-token" };
    }

    await lockPerson(transaction, known.person);

    // Somebody may have forgotten them while this waited.
    const link = await transaction.tokens.read(token);

    if (link === null) {
      return { status: "unknown-token" };
    }

    await writePreference(transaction, {
      ...link,
      name: getToday(app, link.name),
      wanted: false,
    });

    return { status: "done" };
  });
