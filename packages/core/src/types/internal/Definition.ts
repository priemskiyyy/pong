import type { Kind } from "src/types/Kind";

/** What a notification remembers in its type. */
export type Definition = {
  kind: Kind;
  who: PropertyKey;
  read: unknown;
  data: unknown;
  channels: PropertyKey;
  /** The channels themselves, to notice another one with the same name. */
  uses: unknown;
};
