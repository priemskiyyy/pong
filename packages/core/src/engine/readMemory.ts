import { toMilliseconds } from "src/engine/values/toMilliseconds";
import type { OpenStore } from "src/types/internal/OpenStore";

/** With a history of 30 days, that is almost a year more: what is sent once a year is still not sent twice. */
const LONGER = 12;

/** How long a store keeps a message after the last news, and how much longer it keeps the key, so that the same is not sent again. In milliseconds. */
export const readMemory = ({ history }: OpenStore) => {
  const messages = history === null ? Infinity : toMilliseconds(history);

  return { messages, keys: messages * LONGER };
};
