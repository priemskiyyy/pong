import { Data } from "effect";

/** Why the app ends its transaction without a commit. */
export class RolledBack extends Data.TaggedError("RolledBack") {}
