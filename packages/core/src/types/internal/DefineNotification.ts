import type { Fields } from "src/types/Fields";
import type { NotificationOptions } from "src/types/internal/NotificationOptions";
import type { WithoutEffects } from "src/types/internal/WithoutEffects";
import type { Kind } from "src/types/Kind";
import type { Notification } from "src/types/Notification";

export type DefineNotification<Channels, Recipients, Unlocked> = <
  const Kinds extends Kind,
  const Who extends keyof Recipients,
  Data extends Fields,
  Names extends PropertyKey,
>(
  notification: NotificationOptions<
    Channels,
    Recipients,
    Unlocked,
    Kinds,
    Who,
    Data,
    Names
  > & { data: WithoutEffects<Data> },
) => Notification<{
  kind: Kinds;
  who: Who;
  read: Recipients[Who];
  data: Data;
  channels: Names;
  uses: Pick<Channels, Names & keyof Channels>;
}>;
