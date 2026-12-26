import { findSameKey } from "src/oracles/models/findSameKey";
import { isSameLetter } from "src/oracles/models/isSameLetter";
import type { PastWorld } from "src/oracles/types/PastWorld";
import type { ProviderRequest } from "src/oracles/types/ProviderRequest";

/** Which message a request was about. A request that is tried again is still about the same one, even if it was cancelled and sent anew in between. */
export const findLife = (
  past: PastWorld,
  request: ProviderRequest,
  id: string,
) => {
  const { event } = findSameKey(past, request)[0] ?? request;

  const letter = {
    notification: request.notification,
    person: request.to,
    id,
  };

  return (
    past.lives
      .filter((life) => isSameLetter(life.letter, letter) && life.began < event)
      .at(-1) ?? null
  );
};
