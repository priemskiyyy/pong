import { loadFields } from "src/engine/delivering/loadFields";
import { parseStored } from "src/engine/delivering/parseStored";
import type { Loaded } from "src/types/internal/Loaded";
import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";
import type { Settle } from "src/types/internal/Settle";
import type { StoredMessage } from "src/types/StoredMessage";

/** The data of all messages of a group, with one read for each kind of entity. */
export const loadMessages = async (
  settle: Settle,
  notification: NotificationImplementation,
  messages: StoredMessage[],
): Promise<{ stored: StoredMessage; loaded: Loaded }[]> => {
  const parsed = await Promise.all(
    messages.map(async (stored) => ({
      stored,
      result: await parseStored(notification, stored),
    })),
  );

  const valid = parsed.flatMap(({ result }) => {
    if (result.status === "invalid") {
      return [];
    }

    return [result.data];
  });

  const fill = await loadFields(settle, notification, valid);

  return parsed.map(({ stored, result }) => {
    if (result.status === "invalid") {
      return { stored, loaded: { status: "outdated", error: result.error } };
    }

    return { stored, loaded: fill(result.data) };
  });
};
