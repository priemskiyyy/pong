import type { ProviderRequest } from "src/races/types/ProviderRequest";
import type { Snapshot } from "src/races/types/Snapshot";

/** Requests with the same key are one and the same for the provider. */
export const listSameKey = (
  { requests }: Pick<Snapshot, "requests">,
  { key }: Pick<ProviderRequest, "key">,
) => requests.filter((one) => one.key === key);
