import type { PersonOf } from "src/types/internal/PersonOf";

/** The channels that this kind of person has an address for. */
export type Reach<Read, Channels> =
  PersonOf<Read> extends { addresses: infer Addresses }
    ? keyof Addresses & keyof Channels
    : never;
