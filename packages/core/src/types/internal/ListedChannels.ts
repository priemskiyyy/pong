import type { AtLeastOne } from "src/types/internal/AtLeastOne";
import type { Reach } from "src/types/internal/Reach";
import type { Unreachable } from "src/types/internal/Unreachable";
import type { UnreachableChannel } from "src/types/internal/UnreachableChannel";

/** Infers the names of the listed channels, and says what is wrong with one that cannot be used. */
export type ListedChannels<
  Channels,
  Recipients,
  Who extends keyof Recipients,
  Names extends PropertyKey,
> = AtLeastOne<Names> & {
  [
    Name in Unreachable<Names, Who, Reach<Recipients[Who], Channels>>
  ]: UnreachableChannel<Name, Who, Channels>;
} & { [Name in Names]?: unknown };
