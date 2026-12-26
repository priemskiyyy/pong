import { Data } from "effect";

/** What a service of a test fails with. */
export class Missing extends Data.TaggedError("Missing")<{ what: string }> {}
