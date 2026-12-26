import type { StoredMessage } from "src/types/StoredMessage";

export const toMessage = (
  id: string,
  change: Partial<StoredMessage> = {},
): StoredMessage => ({
  id,
  name: "chat.newMessage",
  person: 'user:"bob"',
  key: `key of ${id}`,
  data: { n: 1 },
  group: null,
  sent: 1000,
  seen: null,
  trace: null,
  ...change,
});
