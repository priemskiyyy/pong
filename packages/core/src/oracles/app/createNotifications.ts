import { MINUTE } from "src/engine/time/MINUTE";
import { entity, link, secret } from "src/index";
import type { createApp } from "src/oracles/app/createApp";
import { START } from "src/oracles/START";
import type { AppState } from "src/oracles/types/AppState";
import type { WrittenContent } from "src/oracles/types/WrittenContent";
import { z } from "zod";

const opens = link("https://app.example.com");
const toMinute = (time: Date) => (time.getTime() - START) / MINUTE;
const write = (content: WrittenContent) => JSON.stringify(content);

/** One notification of each kind, and one that can be moved, so that every rule of Pong matters to one of them. */
export const createNotifications = (
  pong: ReturnType<typeof createApp>,
  state: AppState,
) => {
  const message = entity({
    id: z.string(),
    load: async (ids) =>
      ids.flatMap((id) => {
        if (state.deleted.has(id)) {
          return [];
        }

        return [{ id }];
      }),
  });

  const room = entity({
    id: z.string(),
    load: async (ids) => ids.map((id) => ({ id })),
  });

  return {
    chat: pong.notification({
      kind: "activity",
      to: "user",
      data: { message, room },
      access: ({ room, to }) => {
        if (state.isBroken) {
          throw new Error("The database of the app is away");
        }

        return !state.left.has(`${to.id} ${room.id}`);
      },
      group: { by: ({ room }) => room, within: "5m" },
      channels: { push: "now", email: { after: "1h", unless: "seen" } },
      content: ({ to, now, all, count }) => ({
        title: write({
          to: to.id,
          notification: "chat",
          ids: all.map(({ message }) => message.id),
          count,
          title: "",
          minute: toMinute(now),
        }),
        text: "",
        opens,
      }),
    }),
    code: pong.notification({
      kind: "urgent",
      to: "user",
      data: { id: z.string(), code: secret(z.string()) },
      access: "everyone",
      channels: {
        push: "now",
        email: {
          content: ({ to, now, id, code, count }) => ({
            title: write({
              to: to.id,
              notification: "code",
              ids: [id],
              count,
              title: "",
              minute: toMinute(now),
            }),
            text: code,
          }),
        },
        sms: {
          when: { unless: "email" },
          content: ({ to, now, id, code, count }) => ({
            title: write({
              to: to.id,
              notification: "code",
              ids: [id],
              count,
              title: "",
              minute: toMinute(now),
            }),
            text: code,
          }),
        },
      },
      content: (shown) => ({
        title: write({
          to: shown.to.id,
          notification: "code",
          ids: [shown.id],
          count: shown.count,
          title: "",
          minute: toMinute(shown.now),
        }),
        // Whatever arrives here goes to a channel that may not carry a secret.
        text: JSON.stringify(shown),
        opens,
      }),
    }),
    digest: pong.notification({
      kind: "news",
      to: "user",
      data: { id: z.string() },
      access: "everyone",
      channels: { push: "now", email: "now" },
      content: ({ to, now, id, count }) => ({
        title: write({
          to: to.id,
          notification: "digest",
          ids: [id],
          count,
          title: "",
          minute: toMinute(now),
        }),
        text: "",
        opens,
      }),
    }),
    reminder: pong.notification({
      kind: "activity",
      to: "user",
      data: { id: z.string(), title: z.string() },
      access: "everyone",
      unique: ({ id }) => id,
      channels: { push: "now" },
      content: ({ to, now, id, title, count }) => ({
        title: write({
          to: to.id,
          notification: "reminder",
          ids: [id],
          count,
          title,
          minute: toMinute(now),
        }),
        text: "",
        opens,
      }),
    }),
  };
};
