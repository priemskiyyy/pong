import type { Context, Effect, Layer } from "effect";
import type { EffectNotify } from "src/effect/types/internal/EffectNotify";
import type { EffectPerson } from "src/effect/types/internal/EffectPerson";
import type { EffectTree } from "src/effect/types/internal/EffectTree";
import type { EffectWebhooks } from "src/effect/types/internal/EffectWebhooks";
import type { PeopleNeeds } from "src/effect/types/internal/PeopleNeeds";
import type { PromisedPeople } from "src/effect/types/internal/PromisedPeople";
import type { TreeNeeds } from "src/effect/types/internal/TreeNeeds";
import type { PongFailure } from "src/effect/utils/PongFailure";
import type { PongStore } from "src/effect/utils/PongStore";
import type { PersonFor } from "src/types/internal/PersonFor";
import type { Served } from "src/types/Served";
import type { Someone } from "src/types/Someone";

/** The service that `pong.Service()` makes: a tag for `notify`, and next to it everything else that `serve()` returns in the core. */
export type EffectService<
  Self,
  Id extends string,
  Features extends EffectTree,
  Channels,
  Recipients,
  PluginName extends string,
  Unlocked,
  PluginServices,
> = Context.ServiceClass<
  Self,
  Id,
  EffectNotify<
    Features,
    PluginName,
    Unlocked,
    PeopleNeeds<Recipients>,
    PluginServices
  >
> & {
  /** Enough to send. Your own plugins hear about it, so it needs what they need. */
  layer: Layer.Layer<Self, PongFailure, PongStore | PluginServices>;
  /** Delivers as long as it is there. Needs everything that your notifications and your people need. */
  worker: Layer.Layer<
    never,
    PongFailure,
    PongStore | TreeNeeds<Features> | PeopleNeeds<Recipients> | PluginServices
  >;
  /** Without a process that stays: sends what is due now. Call it from a cron, or after a request. `next` says when it is needed again. */
  runWorker: Effect.Effect<
    { next: Date | null },
    PongFailure,
    PongStore | TreeNeeds<Features> | PeopleNeeds<Recipients> | PluginServices
  >;
  /** What a provider tells us later. */
  confirm: EffectWebhooks<Channels, PeopleNeeds<Recipients> | PluginServices>;
  /** Everything about one person: their switches, their inbox, and forgetting them. */
  person: <Who extends Someone<PromisedPeople<Recipients>>>(
    who: Who,
  ) => EffectPerson<
    PersonFor<Features, Channels, PromisedPeople<Recipients>, Who, Unlocked>,
    PluginServices
  >;
  /** Answers the hooks of `@priemskiyyy/pong-react`: the inbox and the switches of the person that `as` names. Take that one from your own session, and never from the request. */
  respond: (
    request: Request,
    options: { as: Someone<PromisedPeople<Recipients>> },
  ) => Effect.Effect<Response, PongFailure, PongStore | PluginServices>;
  /** The page behind the link in every news message. */
  unsubscribe: (
    token: string,
  ) => Effect.Effect<
    { status: "done" } | { status: "unknown-token" },
    PongFailure,
    PongStore | PluginServices
  >;
  /** The same app as `serve()` of the core returns it, for `createTestPong()`, `createPreview()`, the `pong` command and the hooks. */
  served: Effect.Effect<
    Served<
      Features,
      Channels,
      PromisedPeople<Recipients>,
      never,
      PluginName,
      Unlocked
    >,
    PongFailure,
    PongStore | TreeNeeds<Features> | PeopleNeeds<Recipients> | PluginServices
  >;
};
