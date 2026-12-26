import { readCommon } from "src/engine/delivering/readCommon";
import { readOpened } from "src/engine/delivering/readOpened";
import { readSecrets } from "src/engine/delivering/readSecrets";
import { readWords } from "src/engine/delivering/readWords";
import { getRecipient } from "src/engine/people/getRecipient";
import { isRecord } from "src/engine/values/isRecord";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { ChannelImplementation } from "src/types/internal/ChannelImplementation";
import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";
import type { PersonRecord } from "src/types/internal/PersonRecord";
import type { Values } from "src/types/internal/Values";
import type { Opened } from "src/types/Opened";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoredMessage } from "src/types/StoredMessage";

type Words = StoredDelivery["copy"];

const readCopy = (content: unknown): Words => {
  if (!isRecord(content)) {
    return null;
  }

  return readWords(content.title, content.text, content.link);
};

/** The words for one channel: its own, or the common ones in its form. Secrets are only for its own words, and an inbox never keeps them. */
export const writeContent = async (
  app: AppImplementation,
  options: {
    name: string;
    notification: NotificationImplementation;
    channel: { name: string; implementation: ChannelImplementation };
    message: Values & { to: PersonRecord };
    now: number;
    latest: StoredMessage;
    unsubscribe: string | null;
  },
): Promise<{
  content: unknown;
  page: Opened | null;
  copy: Words;
  isSecret: boolean;
}> => {
  const { name, notification, channel, now, latest, unsubscribe } = options;

  // Whoever changes the time does so only for themselves.
  const createMessage = () => ({ ...options.message, now: new Date(now) });

  const {
    content: convert,
    isPrivate,
    isInbox,
    opensPage,
  } = channel.implementation;

  const own = notification.channels.get(channel.name)?.content ?? null;

  const writeCommon = async () => {
    const { words, opens } = readCommon(
      name,
      await notification.content(createMessage()),
    );

    return {
      words,
      page: opensPage ? await readOpened(name, opens) : null,
      content: convert({
        ...words,
        unsubscribe,
        to: getRecipient(notification.who, options.message.to),
      }),
    };
  };

  if (own === null) {
    const { words, page, content } = await writeCommon();

    return {
      content,
      page,
      copy: isInbox ? (readCopy(content) ?? words) : null,
      isSecret: false,
    };
  }

  const isSecret =
    isPrivate &&
    [...notification.fields.values()].some(({ type }) => type === "secret");

  const secrets = isSecret ? await readSecrets(app, notification, latest) : {};

  const content = await app.settle(own({ ...createMessage(), ...secrets }));

  const copy = isInbox && !isSecret ? readCopy(content) : null;

  // Its own words say nothing about the page. And an inbox without words of its own shows the common ones.
  if (!opensPage && (!isInbox || copy !== null)) {
    return { content, page: null, copy, isSecret };
  }

  const { words, page } = await writeCommon();

  return { content, page, copy: isInbox ? (copy ?? words) : null, isSecret };
};
