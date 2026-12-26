import { isBounce } from "src/oracles/models/isBounce";
import { askThen } from "src/oracles/models/askThen";
import { findRequests } from "src/oracles/models/findRequests";
import type { ChannelName } from "src/oracles/types/ChannelName";
import type { Life } from "src/oracles/types/Life";
import type { PastWorld } from "src/oracles/types/PastWorld";
import type { ProviderRequest } from "src/oracles/types/ProviderRequest";

/** Did this channel certainly not reach them, before that request? Then another one may go in its place. */
export const hasFailed = (
  past: PastWorld,
  { life, channel }: { life: Life; channel: ChannelName },
  before: ProviderRequest,
) => {
  const wasRefused = findRequests(past, life, channel).some(
    ({ number, answer }) =>
      number < before.number &&
      (answer === "refused" ||
        answer === "address-gone" ||
        answer === "unwanted" ||
        past.log.confirmed.some(
          ({ event, request, status }) =>
            request === number && event < before.event && isBounce(status),
        )),
  );

  const hasLostAddress = past.events.some(
    ({ type }, index) =>
      type === "pass" &&
      index > life.began &&
      index <= before.event &&
      askThen(past, index).getAddress(life.letter.person, channel) === null,
  );

  return wasRefused || hasLostAddress;
};
