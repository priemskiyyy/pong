import type { ContentOf } from "src/types/internal/ContentOf";
import type { OwnMessage } from "src/types/internal/OwnMessage";

/** The content of one channel in its own words. */
export type OwnContent<Target, Data, Person, Kinds> = (
  message: OwnMessage<Target, Data, Person, Kinds>,
) => ContentOf<Target> | Promise<ContentOf<Target>>;
