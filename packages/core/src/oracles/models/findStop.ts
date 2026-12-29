import { isDoubt } from "src/oracles/models/isDoubt";
import type { Life } from "src/oracles/types/Life";
import type { ProviderRequest } from "src/oracles/types/ProviderRequest";

/** Did they see or cancel it after a request that nobody heard back from, and before this one with the same key? It cannot leave a request that others of its group still wait for, but if that never arrives, this is how it ended. */
export const findStop = (
  requests: ProviderRequest[],
  request: ProviderRequest,
  life: Life,
) => {
  const doubt = requests.find((one) => one.key === request.key && isDoubt(one));

  if (doubt === undefined) {
    return null;
  }

  const isBetween = (event: number) =>
    event > doubt.event && event < request.event;

  if (life.seen.some(isBetween)) {
    return "seen";
  }

  if (life.ended !== null && isBetween(life.ended)) {
    return "cancelled";
  }

  return null;
};
