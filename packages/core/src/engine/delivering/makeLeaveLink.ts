import { getLeaveUrl } from "src/engine/delivering/getLeaveUrl";
import { lockTaken } from "src/engine/delivering/lockTaken";
import type { Engine } from "src/types/internal/Engine";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** The link to leave that every news has. The same person keeps the same one. */
export const makeLeaveLink = async (
  { app, store, environment }: Engine,
  delivery: StoredDelivery,
  name: string,
) => {
  const { person, channel } = delivery;

  const token = await store.transaction(async (transaction) => {
    const token = environment.ids.create();

    // Then nobody gets this link, and nothing about somebody who was forgotten may be written down.
    if ((await lockTaken(transaction, delivery)) === null) {
      return token;
    }

    return transaction.tokens.take({ person, name, channel, token });
  });

  return getLeaveUrl(app, token);
};
