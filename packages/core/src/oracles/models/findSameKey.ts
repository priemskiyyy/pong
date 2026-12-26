import type { PastWorld } from "src/oracles/types/PastWorld";
import type { ProviderRequest } from "src/oracles/types/ProviderRequest";

/** Every earlier request with the same key: for the provider, those are one and the same. */
export const findSameKey = (
  { log }: PastWorld,
  { number, key }: ProviderRequest,
) => log.requests.filter((one) => one.number < number && one.key === key);
