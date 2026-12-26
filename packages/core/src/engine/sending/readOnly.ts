import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";
import { PongError } from "src/utils/PongError";

/** The channels that were chosen for this call, or `null` for all. */
export const readOnly = (
  { channels }: NotificationImplementation,
  only: string[] | undefined,
) => {
  if (only === undefined) {
    return null;
  }

  const unknown = only.find((channel) => !channels.has(channel));

  if (unknown === undefined && only.length > 0) {
    return only;
  }

  throw new PongError({
    code: "INVALID_DATA",
    message: `only takes channels of this notification: ${[...channels.keys()].join(", ")}`,
  });
};
