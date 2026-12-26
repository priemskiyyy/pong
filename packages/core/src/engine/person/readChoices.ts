import type { Choice } from "src/types/internal/Choice";
import { PongError } from "src/utils/PongError";

/** What somebody switched on or off, for one name. Refuses a channel that is not there, or anything but a yes and a no. */
export const readChoices = (
  name: string,
  channels: object,
  given: Iterable<string>,
): Choice[] => {
  const known = new Set(given);
  const entries: [string, unknown][] = Object.entries(channels);

  return entries.flatMap(([channel, wanted]) => {
    if (wanted === undefined) {
      return [];
    }

    if (!known.has(channel) || typeof wanted !== "boolean") {
      throw new PongError({
        code: "INVALID_DATA",
        message: `Switch these channels on or off, with true or false: ${[...known].join(", ")}`,
      });
    }

    return [{ name, channel, wanted }];
  });
};
