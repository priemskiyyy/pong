import { hashText } from "src/engine/values/hashText";
import { toStableJson } from "src/engine/values/toStableJson";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Json } from "src/types/internal/Json";

/** The line in which messages to these addresses stand, or `null` if its provider takes any number of them. */
export const getLine = async (
  { channels }: AppImplementation,
  channel: string,
  addresses: Json[],
) => {
  const pause = channels.get(channel)?.pace.address ?? 0;

  if (pause === 0) {
    return null;
  }

  return `${channel} ${await hashText(toStableJson(addresses))}`;
};
