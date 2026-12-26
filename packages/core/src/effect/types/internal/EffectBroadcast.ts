import type { Effect } from "effect";
import type { TimeNeeds } from "src/effect/types/internal/TimeNeeds";
import type { PongFailure } from "src/effect/utils/PongFailure";
import type { At } from "src/types/At";
import type { Definition } from "src/types/internal/Definition";
import type { IdOf } from "src/types/internal/IdOf";
import type { SentData } from "src/types/internal/SentData";

export type EffectBroadcast<Described extends Definition, PeopleServices> = {
  /** To everybody that `audience` finds, page by page, and never to more than `max`. If it fails halfway, run it again: whoever has the message already does not get it twice. */
  broadcast: <Failure, Services, When extends At = never>(
    message: SentData<Described["data"]>,
    options: {
      audience: (
        after: IdOf<Described["read"]> | null,
      ) => Effect.Effect<IdOf<Described["read"]>[], Failure, Services>;
      max: number;
      at?: When;
    },
  ) => Effect.Effect<
    { status: "queued"; people: { count: number } },
    PongFailure | Failure,
    Services | TimeNeeds<When, PeopleServices>
  >;
};
