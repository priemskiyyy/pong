import type { PushMessage } from "src/types/internal/PushMessage";

/** One push on its way, with whatever a test wants to be different. */
export const toMessage = (
  name: string,
  {
    content,
    ...message
  }: Partial<Omit<PushMessage, "content">> & {
    content?: Partial<PushMessage["content"]>;
  } = {},
): PushMessage => ({
  key: `push:${name}`,
  address: { token: `ExponentPushToken[${name}]` },
  expires: new Date("2026-01-02T12:00:00.900Z"),
  notification: { name: "chat.newMessage", kind: "activity" },
  group: null,
  unsubscribe: null,
  page: null,
  ...message,
  content: { title: `Hello ${name}`, body: name, ...content },
});
