import type { Duration } from "src/types/Duration";
import type { Hint } from "src/types/Hint";
import type { Around } from "src/types/internal/Around";
import type { ChannelUse } from "src/types/internal/ChannelUse";
import type { CheckedFields } from "src/types/internal/CheckedFields";
import type { Flat } from "src/types/internal/Flat";
import type { KeyData } from "src/types/internal/KeyData";
import type { KeyValue } from "src/types/internal/KeyValue";
import type { ListedChannels } from "src/types/internal/ListedChannels";
import type { OpenData } from "src/types/internal/OpenData";
import type { OpensOf } from "src/types/internal/OpensOf";
import type { OwnContent } from "src/types/internal/OwnContent";
import type { Permission } from "src/types/internal/Permission";
import type { PersonOf } from "src/types/internal/PersonOf";
import type { Question } from "src/types/internal/Question";
import type { Kind } from "src/types/Kind";

export type NotificationOptions<
  Channels,
  Recipients,
  Unlocked,
  Kinds extends Kind,
  Who extends keyof Recipients,
  Data,
  Names extends PropertyKey,
> = {
  /** `urgent` goes first and cannot be switched off. `news` goes only to people who said yes. */
  kind: Kinds extends "news"
    ? "news" extends Unlocked
      ? Kinds
      : Hint<'Add consent() to plugins to use kind: "news"'>
    : Kinds;
  /** Which kind of person gets it: a key of `people`. */
  to: Who;
  /** What it is about. The same data for the same person is sent once. If less than all of it decides that, see `unique`. */
  data: Data & CheckedFields<Data, Unlocked>;
  /** Who may see it. Asked again right before every channel. A decision of `@priemskiyyy/grant` is an answer, too: with `unknown`, Pong asks again a minute later. */
  access:
    | "everyone"
    | ((
        message: Question<Data, PersonOf<Recipients[Who]>>,
      ) => Permission | Promise<Permission>);
  /** Where it goes, and when. */
  channels: ListedChannels<Channels, Recipients, Who, Names> & {
    [Name in keyof Channels]?: ChannelUse<
      OwnContent<Channels[Name], Data, PersonOf<Recipients[Who]>, Kinds>,
      Kinds,
      Exclude<NoInfer<Names>, Name>,
      Unlocked
    >;
  };
  /** What it says, once for all channels. */
  content: (
    message: Flat<
      OpenData<Data> & Around<Data, PersonOf<Recipients[Who]>, Kinds>
    >,
  ) => { title: string; text: string; opens: OpensOf<Channels, Names> };
  /** Several at once become one, with a `count`. */
  group?: Kinds extends "activity"
    ? { by: (message: Flat<KeyData<Data>>) => KeyValue; within: Duration }
    : Hint<'Only kind: "activity" can be grouped'>;
  /** What makes it the same message for one person, for example `({ comment }) => comment`. The first one counts. Without it: all of the data. */
  unique?: (message: Flat<KeyData<Data>>) => KeyValue;
  /** Too late to be useful, counted from when each channel is due. Without it: 10 minutes if urgent, a day, or 3 days for news. */
  expires?: Duration;
  /** Is it still true? Asked right before every channel, for example `({ party, now }) => party.starts > now`. */
  relevant?: (
    message: Question<Data, PersonOf<Recipients[Who]>>,
  ) => boolean | Promise<boolean>;
  /** For one person, also if it is urgent. More than that is not even queued. It counts what was asked for, also if it was cancelled later. */
  limit?: { max: number; within: Duration };
  /** So long after the last one was sent, the same data counts as new, but never while that one still waits. Without it: never. */
  again?: { after: Duration };
};
