import type { IsUnion } from "src/types/internal/IsUnion";

/** The listed channels that cannot be used. None, as long as no channel is listed at all, or nobody knows who gets it. */
export type Unreachable<Names, Who, Reachable> = string extends Names
  ? never
  : IsUnion<Who> extends true
    ? never
    : Exclude<Names, Reachable>;
