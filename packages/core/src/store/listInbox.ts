import type { Session } from "src/store/Session";
import type { StoredMessage } from "src/types/StoredMessage";

/** When the last of them was seen, or `null` if one was not. */
const findSeen = (messages: StoredMessage[]) =>
  messages.reduce<number | null>((last, { seen }) => {
    if (last === null || seen === null) {
      return null;
    }

    return Math.max(last, seen);
  }, 0);

/** What an inbox shows to this person, the newest first. */
export const listInbox = (
  { deliveries, messages, check }: Session,
  person: string,
) => {
  check();

  return deliveries
    .list(`person ${person}`)
    .flatMap((delivery) => {
      const { copy, lifecycle } = delivery;

      if (
        copy === null ||
        lifecycle.state !== "done" ||
        lifecycle.left === null
      ) {
        return [];
      }

      const seen = findSeen(
        messages.pick(delivery.messages.map(({ id }) => id)),
      );

      return [{ delivery, left: lifecycle.left, seen }];
    })
    .reverse()
    .sort((one, other) => other.left - one.left);
};
