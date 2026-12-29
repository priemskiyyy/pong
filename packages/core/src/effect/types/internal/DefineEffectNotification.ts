import type { ContentNeeds } from "src/effect/types/internal/ContentNeeds";
import type { EffectFields } from "src/effect/types/internal/EffectFields";
import type { EffectNotificationOptions } from "src/effect/types/internal/EffectNotificationOptions";
import type { Later } from "src/effect/types/internal/Later";
import type { Needs } from "src/effect/types/internal/Needs";
import type { NeedsOf } from "src/effect/types/internal/NeedsOf";
import type { PeopleNeeds } from "src/effect/types/internal/PeopleNeeds";
import type { PromisedPeople } from "src/effect/types/internal/PromisedPeople";
import type { ServicesOf } from "src/effect/types/internal/ServicesOf";
import type { Permission } from "src/types/internal/Permission";
import type { Kind } from "src/types/Kind";
import type { Notification } from "src/types/Notification";

export type DefineEffectNotification<Channels, Recipients, Unlocked> = <
  const Kinds extends Kind,
  const Who extends keyof Recipients,
  Data extends EffectFields,
  Names extends PropertyKey,
  Uses,
  Access extends Later<Permission> = never,
  Relevant extends Later<boolean> = never,
>(
  notification: EffectNotificationOptions<
    Channels,
    PromisedPeople<Recipients>,
    Unlocked,
    Kinds,
    Who,
    Data,
    Names,
    Access,
    Relevant,
    Uses
  >,
) => Notification<{
  kind: Kinds;
  who: Who;
  read: PromisedPeople<Recipients>[Who];
  data: Data;
  channels: Names;
  uses: Pick<Channels, Names & keyof Channels>;
}> &
  Needs<
    | NeedsOf<Data>
    | ServicesOf<Access>
    | ServicesOf<Relevant>
    | ContentNeeds<Uses>
    | PeopleNeeds<Recipients>
  >;
