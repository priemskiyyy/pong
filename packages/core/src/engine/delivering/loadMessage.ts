import { loadFields } from "src/engine/delivering/loadFields";
import { parseStored } from "src/engine/delivering/parseStored";
import type { Loaded } from "src/types/internal/Loaded";
import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";
import type { Settle } from "src/types/internal/Settle";
import type { StoredMessage } from "src/types/StoredMessage";

/** The data of one message, whatever happens to the others of its group. */
export const loadMessage = async (
  settle: Settle,
  notification: NotificationImplementation,
  stored: StoredMessage,
): Promise<Loaded> => {
  const result = await parseStored(notification, stored);

  if (result.status === "invalid") {
    return { status: "outdated", error: result.error };
  }

  const fill = await loadFields(settle, notification, [result.data]);

  return fill(result.data);
};
