import type { Alone } from "src/types/internal/Alone";
import type { StartsOff } from "src/types/internal/StartsOff";
import type { Kind } from "src/types/Kind";
import type { When } from "src/types/When";

/** What stands behind the name of a channel: when it goes, and what it says. */
export type ChannelUse<
  Content,
  Kinds extends Kind,
  Other extends PropertyKey,
  Unlocked,
> =
  | Alone<When<Kinds, Other>>
  | {
      when?: When<Kinds, Other>;
      /** This channel's own words. */
      content?: Content;
      /** Off until the person switches it on. */
      default?: StartsOff<Kinds, Unlocked>;
      after?: undefined;
      unless?: undefined;
    };
