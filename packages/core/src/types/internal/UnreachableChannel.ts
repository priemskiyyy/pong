import type { Hint } from "src/types/Hint";

/** Why a listed channel cannot be used: this kind of person has no address for it, or there is no such channel. */
export type UnreachableChannel<Name, Who, Channels> =
  Name extends keyof Channels & string
    ? Hint<`people.${Who & string} returns no address for "${Name}"`>
    : Hint<`There is no channel "${Name & string}"`>;
