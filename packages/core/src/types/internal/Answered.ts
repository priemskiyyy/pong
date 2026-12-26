import type { Result } from "src/types/internal/Result";

/** A request that is through. */
export type Answered = {
  result: Result;
  /** The hashes of the addresses that the provider does not know any more. */
  dead: string[];
  /** They want no more of it on this channel. */
  isUnwanted: boolean;
};
