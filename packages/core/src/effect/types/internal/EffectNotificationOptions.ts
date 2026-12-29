import type { EffectContent } from "src/effect/types/internal/EffectContent";
import type { Later } from "src/effect/types/internal/Later";
import type { ChannelUse } from "src/types/internal/ChannelUse";
import type { ListedChannels } from "src/types/internal/ListedChannels";
import type { NotificationOptions } from "src/types/internal/NotificationOptions";
import type { Permission } from "src/types/internal/Permission";
import type { PersonOf } from "src/types/internal/PersonOf";
import type { Question } from "src/types/internal/Question";
import type { Kind } from "src/types/Kind";

/** The same as in the core, but what may ask somebody can answer with an Effect. */
export type EffectNotificationOptions<
  Channels,
  Recipients,
  Unlocked,
  Kinds extends Kind,
  Who extends keyof Recipients,
  Data,
  Names extends PropertyKey,
  Access extends Later<Permission>,
  Relevant extends Later<boolean>,
  Uses,
> = Omit<
  NotificationOptions<Channels, Recipients, Unlocked, Kinds, Who, Data, Names>,
  "access" | "relevant" | "channels"
> & {
  /** Who may see it. Asked again right before every channel. A decision of `@priemskiyyy/grant` is an answer, too: with `unknown`, Pong asks again a minute later. */
  access:
    | "everyone"
    | ((message: Question<Data, PersonOf<Recipients[Who]>>) => Access);
  /** Is it still true? Asked right before every channel, for example `({ party, now }) => party.starts > now`. */
  relevant?: (message: Question<Data, PersonOf<Recipients[Who]>>) => Relevant;
  /** Where it goes, and when. */
  channels: ListedChannels<Channels, Recipients, Who, Names> & {
    [Name in keyof Channels]?: ChannelUse<
      EffectContent<Channels[Name], Data, PersonOf<Recipients[Who]>, Kinds>,
      Kinds,
      Exclude<NoInfer<Names>, Name>,
      Unlocked
    >;
  } & Uses;
};
