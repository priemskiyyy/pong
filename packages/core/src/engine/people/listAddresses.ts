import { toJson } from "src/engine/values/toJson";
import { toStableJson } from "src/engine/values/toStableJson";
import type { Json } from "src/types/internal/Json";

const isMissing = (address: unknown) =>
  address === null || address === undefined || address === "";

/** What a person has for a channel: one address, a list of them, or nothing. The same one twice counts once, or that phone would ring twice. */
export const listAddresses = (given: unknown): Json[] => {
  const all: unknown[] = Array.isArray(given) ? given : [given];

  const found = new Map(
    all.flatMap((address): [string, Json][] => {
      if (isMissing(address)) {
        return [];
      }

      const plain = toJson(address);

      return [[toStableJson(plain), plain]];
    }),
  );

  return [...found.values()];
};
