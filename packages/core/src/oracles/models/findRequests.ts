import { findLife } from "src/oracles/models/findLife";
import type { ChannelName } from "src/oracles/types/ChannelName";
import type { Life } from "src/oracles/types/Life";
import type { PastWorld } from "src/oracles/types/PastWorld";

/** Every request on a channel that was about this message. */
export const findRequests = (
  past: PastWorld,
  life: Life,
  channel: ChannelName,
) =>
  past.log.requests.filter(
    (request) =>
      request.channel === channel &&
      request.ids.includes(life.letter.id) &&
      findLife(past, request, life.letter.id) === life,
  );
