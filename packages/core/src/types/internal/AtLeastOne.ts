import type { Hint } from "src/types/Hint";

/** Without a single channel, TypeScript infers every possible name, or none. */
export type AtLeastOne<Names> = [Names] extends [never]
  ? Hint<'Name at least one channel, for example { push: "now" }'>
  : string extends Names
    ? Hint<'Name at least one channel, for example { push: "now" }'>
    : unknown;
