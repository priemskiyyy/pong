import { writeContent } from "src/engine/delivering/writeContent";
import { getNotification } from "src/engine/getNotification";
import { toJson } from "src/engine/values/toJson";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Going } from "src/types/internal/Going";
import type { PersonRecord } from "src/types/internal/PersonRecord";

/** What a channel hands to its provider for these messages. The newest one speaks for them. */
export const renderMessages = async (
  app: AppImplementation,
  {
    name,
    channel,
    to,
    now,
    going,
    unsubscribe,
  }: {
    name: string;
    channel: string;
    to: PersonRecord;
    now: number;
    going: [Going, ...Going[]];
    unsubscribe: string | null;
  },
) => {
  const implementation = app.channels.get(channel);
  const newest = going.at(-1) ?? going[0];

  if (implementation === undefined) {
    throw new Error(`This Pong has no channel "${channel}"`);
  }

  const { content, page, copy, isSecret } = await writeContent(app, {
    name,
    notification: getNotification(app, name),
    channel: { name: channel, implementation },
    message: {
      ...newest.data,
      to,
      count: going.length,
      all: going.map(({ data }) => data),
      ...(unsubscribe === null ? {} : { unsubscribe }),
    },
    now,
    latest: newest.stored,
    unsubscribe,
  });

  const rendered =
    implementation.render === null
      ? content
      : await implementation.render(content);

  return {
    content: toJson(rendered),
    page,
    copy,
    isSecret,
    newest: newest.stored,
  };
};
