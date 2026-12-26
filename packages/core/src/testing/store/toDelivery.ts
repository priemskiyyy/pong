import { toMember } from "src/testing/store/toMember";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** Waits since 1000, with one message of the same name. */
export const toDelivery = (
  id: string,
  change: Partial<StoredDelivery> = {},
): StoredDelivery => ({
  id,
  notification: { name: "chat.newMessage", kind: "activity" },
  channel: "push",
  person: 'user:"bob"',
  group: null,
  unless: null,
  start: 1000,
  due: 1000,
  waits: { for: "time" },
  tries: 0,
  lifecycle: { state: "pending" },
  messages: [toMember(`message of ${id}`)],
  copy: null,
  ...change,
});
