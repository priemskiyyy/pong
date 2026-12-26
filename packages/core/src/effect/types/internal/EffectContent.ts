import type { Later } from "src/effect/types/internal/Later";
import type { ContentOf } from "src/types/internal/ContentOf";
import type { OwnMessage } from "src/types/internal/OwnMessage";

/** The content of one channel in its own words, or an Effect of it. */
export type EffectContent<Target, Data, Person, Kinds> = (
  message: OwnMessage<Target, Data, Person, Kinds>,
) => Later<ContentOf<Target>>;
