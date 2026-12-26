import type { Effect } from "effect";
import type { PongFailure } from "src/effect/utils/PongFailure";
import type { PongStore } from "src/effect/utils/PongStore";
import type { Webhooks } from "src/types/Webhooks";

/** One function for each channel whose provider calls you back. It needs the people, because one of their addresses can be dead. */
export type EffectWebhooks<Channels, PeopleServices> = {
  [Name in keyof Webhooks<Channels>]: (
    ...args: Parameters<Webhooks<Channels>[Name]>
  ) => Effect.Effect<
    Awaited<ReturnType<Webhooks<Channels>[Name]>>,
    PongFailure,
    PongStore | PeopleServices
  >;
};
