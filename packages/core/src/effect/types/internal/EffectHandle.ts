import type { Effect } from "effect";
import type { EffectSendOptions } from "src/effect/types/internal/EffectSendOptions";
import type { EffectSwitches } from "src/effect/types/internal/EffectSwitches";
import type { TimeNeeds } from "src/effect/types/internal/TimeNeeds";
import type { PongFailure } from "src/effect/utils/PongFailure";
import type { At } from "src/types/At";
import type { Explained } from "src/types/Explained";
import type { Addressee } from "src/types/internal/Addressee";
import type { Definition } from "src/types/internal/Definition";
import type { Flat } from "src/types/internal/Flat";
import type { IdOf } from "src/types/internal/IdOf";
import type { SentData } from "src/types/internal/SentData";
import type { SomeOf } from "src/types/internal/SomeOf";
import type { StoredData } from "src/types/internal/StoredData";
import type { Planned } from "src/types/Planned";
import type { Queued } from "src/types/Queued";

/** `notify.chat.newMessage` as an Effect. `Services` is what the notification and the plugins need, and `PeopleServices` what only its people need. */
export type EffectHandle<
  Described extends Definition,
  PluginName extends string,
  Unlocked,
  Services,
  PeopleServices,
> = {
  /** Writes it down in the transaction it is in, and returns. Rolled back means never sent. */
  <
    const To extends IdOf<Described["read"]> | IdOf<Described["read"]>[],
    When extends At = never,
  >(
    message: { to: To } & SentData<Described["data"]>,
    options?: EffectSendOptions<Described["channels"], When>,
  ): Effect.Effect<
    To extends unknown[] ? Queued[] : Queued,
    PongFailure,
    TimeNeeds<When, PeopleServices>
  >;
  /** They saw it: what still waits for this person is dropped. */
  seen: (
    which: Flat<Addressee<Described> & SomeOf<StoredData<Described["data"]>>>,
  ) => Effect.Effect<void, PongFailure>;
  /** What still waits is dropped. Without `to`: for everybody. The same data can be sent again afterwards. */
  cancel: (
    which:
      | Flat<Addressee<Described> & SomeOf<StoredData<Described["data"]>>>
      | Flat<{ to?: never } & SomeOf<StoredData<Described["data"]>>>,
  ) => Effect.Effect<void, PongFailure>;
  /** Why did it arrive, or not? With only `to`: everything of this notification that they got. */
  explain: (
    which: Flat<Addressee<Described> & Partial<StoredData<Described["data"]>>>,
  ) => Effect.Effect<
    Explained<Described["channels"], PluginName>[],
    PongFailure
  >;
  /** The same call to one person, but nothing is sent or written down. Asks your services what the worker would ask them. */
  plan: (
    message: { to: IdOf<Described["read"]> } & SentData<Described["data"]>,
    options?: EffectSendOptions<Described["channels"], At>,
  ) => Effect.Effect<
    Planned<Described["channels"], PluginName>,
    PongFailure,
    Services | PeopleServices
  >;
} & EffectSwitches<Described, Unlocked, PeopleServices>;
